// RL Hub Ultimate: records career games for the page Replays and opens a replay at a moment.
// Ultimate arms it over RCON before every career game (ultimatereplays_arm <token>). Without that it records nothing.
// Writes only into bakkesmod/data/ultimatereplays: status.json, protokoll.txt and one <token>.json per recorded match.
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <algorithm>
#include <array>
#include <cctype>
#include <charconv>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <locale>
#include <optional>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>
#pragma warning(push, 0)
#include "bakkesmod/plugin/bakkesmodplugin.h"
#include "bakkesmod/wrappers/arraywrapper.h"
#include "bakkesmod/wrappers/GameEvent/ServerWrapper.h"
#include "bakkesmod/wrappers/GameEvent/ReplayDirectorWrapper.h"
#include "bakkesmod/wrappers/GameEvent/ReplaySoccarWrapper.h"
#include "bakkesmod/wrappers/GameObject/BallWrapper.h"
#include "bakkesmod/wrappers/GameObject/CarWrapper.h"
#include "bakkesmod/wrappers/GameObject/PriWrapper.h"
#include "bakkesmod/wrappers/GameObject/TeamWrapper.h"
#include "bakkesmod/wrappers/GameObject/CarComponent/BoostWrapper.h"
#include "bakkesmod/wrappers/PlayerControllerWrapper.h"
#pragma warning(pop)
#pragma comment(lib, "pluginsdk.lib")

namespace fs = std::filesystem;
static constexpr const char* VERSION = "1.0.0";
static constexpr float TAKT = 0.1f;           // one sample every 0.1 s
static constexpr double GUELTIG_MIN = 20.0;   // an arming that no match follows expires

struct Spieler { std::string name; int team = 0; bool bot = false; bool ich = false; };
struct Tor { double t = 0; int uhr = 0, team = 0, schuetze = -1, vorlage = -1, kmh = 0, hoehe = 0; };
using Wagen = std::optional<std::array<int, 5>>; // x, y, z, km/h, boost 0-100

static std::string jetztIso() {
  std::time_t t = std::time(nullptr); std::tm u{}; gmtime_s(&u, &t);
  char b[32]; std::strftime(b, sizeof b, "%Y-%m-%dT%H:%M:%SZ", &u); return b;
}
static std::string json(const std::string& s) {
  std::string r = "\"";
  for (unsigned char c : s) {
    if (c == '"' || c == '\\') { r += '\\'; r += static_cast<char>(c); }
    else if (c < 0x20) { char b[8]; std::snprintf(b, sizeof b, "\\u%04x", c); r += b; }
    else r += static_cast<char>(c);
  }
  return r + "\"";
}
// Independent of the locale the game may have set, which could turn the point into a comma.
static std::string zahl(double d) { char b[64]; auto e = std::to_chars(b, b + sizeof b, d, std::chars_format::fixed, 2); return std::string(b, e.ptr); }
static std::wstring breit(const std::string& s) {
  const int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), static_cast<int>(s.size()), nullptr, 0);
  std::wstring w(static_cast<size_t>(n), L'\0');
  MultiByteToWideChar(CP_UTF8, 0, s.c_str(), static_cast<int>(s.size()), w.data(), n);
  return w;
}
static std::string utf8(const std::wstring& w) {
  const int n = WideCharToMultiByte(CP_UTF8, 0, w.c_str(), static_cast<int>(w.size()), nullptr, 0, nullptr, nullptr);
  std::string s(static_cast<size_t>(n), '\0');
  WideCharToMultiByte(CP_UTF8, 0, w.c_str(), static_cast<int>(w.size()), s.data(), n, nullptr, nullptr);
  return s;
}
static bool gutesToken(const std::string& t) {
  return !t.empty() && t.size() <= 64 && std::all_of(t.begin(), t.end(), [](unsigned char c) { return std::isalnum(c) || c == '-' || c == '_'; });
}

class UltimateReplays : public BakkesMod::Plugin::BakkesModPlugin {
  fs::path ordner;
  std::string token;                 // armed for the next match
  std::chrono::steady_clock::time_point scharf;
  bool laeuft = false;               // a match is being recorded
  int lauf = 0;                      // goes up with every match, so old timers stop

  // The match being recorded
  std::string name, karte, beginn;
  std::chrono::steady_clock::time_point startZeit;
  std::vector<Spieler> spieler;
  std::unordered_map<std::uintptr_t, int> priNummer; // players by their PRI, bots can be renamed after the start
  std::vector<double> zeiten, sekunden;
  std::vector<int> uhren;
  std::vector<std::array<int, 3>> baelle;
  std::vector<std::vector<Wagen>> autos;
  std::vector<std::pair<double, int>> beruehrungen;
  std::vector<Tor> tore;
  std::vector<std::array<double, 3>> demos;
  std::array<int, 2> stand{ 0, 0 };
  bool verlaengerung = false;
  double letztesT = 0, letztesTor = -1; int letzteKmh = 0, letzteHoehe = 0;
  bool uhrGewaehlt = false, replayUhr = false; // one source of time per recording, so t never jumps

  void protokoll(const std::string& text) {
    cvarManager->log("UltimateReplays: " + text);
    const fs::path datei = ordner / "protokoll.txt";
    std::error_code e;
    if (fs::exists(datei, e) && fs::file_size(datei, e) > 256 * 1024) fs::remove(datei, e);
    std::ofstream(datei, std::ios::app) << jetztIso() << " " << text << "\n";
  }

  void schreibe(const fs::path& ziel, const std::string& inhalt) {
    fs::path neu = ziel; neu += ".tmp";
    { std::ofstream f(neu, std::ios::binary | std::ios::trunc); f << inhalt; if (!f) { protokoll("cannot write " + ziel.filename().string()); return; } }
    std::error_code e; fs::rename(neu, ziel, e);
    if (e) protokoll("cannot rename " + ziel.filename().string() + ": " + e.message());
  }

  void status() {
    schreibe(ordner / "status.json", "{\"plugin\":" + json(VERSION) + ",\"geladen\":" + json(jetztIso()) + "}\n");
  }

  ServerWrapper spiel() {
    if (gameWrapper->IsInReplay() || gameWrapper->IsInOnlineGame()) return ServerWrapper(0);
    return gameWrapper->GetCurrentGameState();
  }

  double eigeneZeit() const { return std::chrono::duration<double>(std::chrono::steady_clock::now() - startZeit).count(); }

  // The time of the replay the game records, so that ultimatereplays_play can jump to it. Chosen once, at the first kickoff.
  double replayZeit(ServerWrapper& s, bool aktiv) {
    double r = -1;
    auto rd = s.GetReplayDirector();
    if (!rd.IsNull()) { auto rp = rd.GetReplay(); if (!rp.IsNull()) r = rp.GetReplayTimeSeconds(); }
    if (!uhrGewaehlt && aktiv) { uhrGewaehlt = true; replayUhr = r > 0; protokoll(replayUhr ? "time from the replay" : "time from the clock, the replay gives none"); }
    if (!replayUhr) return eigeneZeit();
    return std::max(r, letztesT);
  }

  int spielerIndex(PriWrapper pri) {
    if (pri.IsNull()) return -1;
    const std::string n = utf8(pri.GetPlayerName().ToWideString());
    const int team = pri.GetTeamNum();
    if (auto da = priNummer.find(pri.memory_address); da != priNummer.end()) { spieler[static_cast<size_t>(da->second)].name = n; return da->second; }
    Spieler neu{ n, team, pri.GetbBot() != 0, false };
    auto pc = gameWrapper->GetPlayerController();
    if (!pc.IsNull()) { auto meins = pc.GetPRI(); neu.ich = !meins.IsNull() && meins.memory_address == pri.memory_address; }
    spieler.push_back(neu);
    priNummer[pri.memory_address] = static_cast<int>(spieler.size() - 1);
    return static_cast<int>(spieler.size() - 1);
  }

  void beginnen() {
    if (laeuft || token.empty()) return;
    if (std::chrono::steady_clock::now() - scharf > std::chrono::duration<double, std::ratio<60>>(GUELTIG_MIN)) { protokoll("arming of " + token + " expired"); token.clear(); return; }
    // Not free play or training, and not the finished game before (the scoreboard of game 1 while game 2 is armed).
    if (gameWrapper->IsInFreeplay() || gameWrapper->IsInCustomTraining()) return;
    auto s = spiel();
    if (s.IsNull() || s.GetbMatchEnded()) return;
    name = token; token.clear(); laeuft = true; ++lauf;
    karte = gameWrapper->GetCurrentMap(); beginn = jetztIso(); startZeit = std::chrono::steady_clock::now();
    spieler.clear(); priNummer.clear(); zeiten.clear(); sekunden.clear(); uhren.clear(); baelle.clear(); autos.clear(); beruehrungen.clear(); tore.clear(); demos.clear();
    // Armed in a running match: goals before it are not ours to count.
    stand = { 0, 0 }; verlaengerung = false; letztesT = 0; letztesTor = -1; uhrGewaehlt = false;
    auto teams = s.GetTeams();
    for (int i = 0; i < teams.Count(); ++i) { auto team = teams.Get(i); if (!team.IsNull() && team.GetTeamNum() <= 1) stand[team.GetTeamNum()] = team.GetScore(); }
    protokoll("recording " + name + " on " + karte);
    takt(lauf);
  }

  void takt(int l) {
    gameWrapper->SetTimeout([this, l](GameWrapper*) { if (!laeuft || l != lauf) return; probe(); takt(l); }, TAKT);
  }

  void probe() {
    auto s = spiel();
    if (s.IsNull()) return;
    const bool aktiv = s.GetbRoundActive() != 0;
    const double t = replayZeit(s, aktiv);
    letztesT = t;
    verlaengerung = verlaengerung || s.GetbOverTime() != 0;
    // Goals: a score that has gone up. The ball values are those of the sample before.
    auto teams = s.GetTeams();
    for (int i = 0; i < teams.Count(); ++i) {
      auto team = teams.Get(i);
      if (team.IsNull()) continue;
      const int nr = team.GetTeamNum(), punkte = team.GetScore();
      if (nr < 0 || nr > 1) continue;
      while (stand[nr] < punkte) { ++stand[nr]; torGefallen(t, s.GetSecondsRemaining(), nr); }
    }
    if (!aktiv) return;
    auto ball = s.GetBall();
    if (ball.IsNull()) return;
    const Vector b = ball.GetLocation();
    letzteKmh = static_cast<int>(std::lround(ball.GetVelocity().magnitude() * 0.036f));
    letzteHoehe = static_cast<int>(std::lround(b.Z));
    zeiten.push_back(t);
    sekunden.push_back(eigeneZeit());
    uhren.push_back(s.GetSecondsRemaining());
    baelle.push_back({ static_cast<int>(std::lround(b.X)), static_cast<int>(std::lround(b.Y)), letzteHoehe });
    std::vector<Wagen> zeile(spieler.size());
    auto cars = s.GetCars();
    for (int i = 0; i < cars.Count(); ++i) {
      auto car = cars.Get(i);
      if (car.IsNull()) continue;
      const int j = spielerIndex(car.GetPRI());
      if (j < 0) continue;
      if (static_cast<size_t>(j) >= zeile.size()) zeile.resize(static_cast<size_t>(j) + 1);
      const Vector p = car.GetLocation();
      auto boost = car.GetBoostComponent();
      zeile[static_cast<size_t>(j)] = std::array<int, 5>{ static_cast<int>(std::lround(p.X)), static_cast<int>(std::lround(p.Y)), static_cast<int>(std::lround(p.Z)),
        static_cast<int>(std::lround(car.GetVelocity().magnitude() * 0.036f)), boost.IsNull() ? 0 : static_cast<int>(std::lround(boost.GetCurrentBoostAmount() * 100.f)) };
    }
    autos.push_back(std::move(zeile));
  }

  void torGefallen(double t, int uhr, int team) {
    // Only touches since the last goal. Scorer: the last touch of the scoring team. Assist: the touch before the scorer's
    // own ones, if it was a team mate within 5 s. Without a touch of the team (own goal) there is no scorer.
    Tor tor{ t, uhr, team, -1, -1, letzteKmh, letzteHoehe };
    double schuss = 0;
    for (auto it = beruehrungen.rbegin(); it != beruehrungen.rend() && it->first > letztesTor; ++it) {
      const int j = it->second; const bool unser = spieler[static_cast<size_t>(j)].team == team;
      if (tor.schuetze < 0) { if (unser) { tor.schuetze = j; schuss = it->first; } continue; }
      if (j == tor.schuetze) continue;
      if (unser && schuss - it->first <= 5.0) tor.vorlage = j;
      break;
    }
    letztesTor = t;
    tore.push_back(tor);
    protokoll("goal for team " + std::to_string(team) + " at " + zahl(t));
  }

  // Not during goal replays or kickoff countdowns, when the round is not running.
  bool zaehlt() { if (!laeuft) return false; auto s = spiel(); return !s.IsNull() && s.GetbRoundActive(); }

  void beruehrt(CarWrapper car) {
    if (car.IsNull() || !zaehlt()) return;
    const int j = spielerIndex(car.GetPRI());
    if (j < 0) return;
    // Two hooks can report the same touch.
    if (!beruehrungen.empty() && beruehrungen.back().second == j && letztesT - beruehrungen.back().first < 0.05) return;
    beruehrungen.emplace_back(letztesT, j);
  }

  void demoliert(CarWrapper car) {
    if (car.IsNull() || !zaehlt()) return;
    demos.push_back({ letztesT, static_cast<double>(spielerIndex(car.GetAttackerPRI())), static_cast<double>(spielerIndex(car.GetPRI())) });
  }

  void beenden(bool fertig) {
    if (!laeuft) return;
    laeuft = false; ++lauf;
    if (zeiten.empty()) { protokoll("nothing recorded for " + name); return; }
    std::ostringstream o;
    o.imbue(std::locale::classic());
    o << "{\"v\":1,\"token\":" << json(name) << ",\"plugin\":" << json(VERSION) << ",\"karte\":" << json(karte)
      << ",\"start\":" << json(beginn) << ",\"ende\":" << json(jetztIso()) << ",\"fertig\":" << (fertig ? "true" : "false")
      << ",\"hz\":10,\"zeit\":" << json(replayUhr ? "replay" : "uhr") << ",\"stand\":[" << stand[0] << "," << stand[1] << "],\"verlaengerung\":" << (verlaengerung ? "true" : "false") << ",\"spieler\":[";
    for (size_t i = 0; i < spieler.size(); ++i) o << (i ? "," : "") << "{\"name\":" << json(spieler[i].name) << ",\"team\":" << spieler[i].team << ",\"bot\":" << (spieler[i].bot ? "true" : "false") << ",\"ich\":" << (spieler[i].ich ? "true" : "false") << "}";
    o << "],\"t\":[";
    for (size_t i = 0; i < zeiten.size(); ++i) o << (i ? "," : "") << zahl(zeiten[i]);
    o << "],\"s\":[";
    for (size_t i = 0; i < sekunden.size(); ++i) o << (i ? "," : "") << zahl(sekunden[i]);
    o << "],\"uhr\":[";
    for (size_t i = 0; i < uhren.size(); ++i) o << (i ? "," : "") << uhren[i];
    o << "],\"ball\":[";
    for (size_t i = 0; i < baelle.size(); ++i) o << (i ? "," : "") << "[" << baelle[i][0] << "," << baelle[i][1] << "," << baelle[i][2] << "]";
    o << "],\"autos\":[";
    for (size_t i = 0; i < autos.size(); ++i) {
      o << (i ? "," : "") << "[";
      for (size_t j = 0; j < spieler.size(); ++j) {
        const Wagen& w = j < autos[i].size() ? autos[i][j] : Wagen{};
        o << (j ? "," : "");
        if (w) o << "[" << (*w)[0] << "," << (*w)[1] << "," << (*w)[2] << "," << (*w)[3] << "," << (*w)[4] << "]"; else o << "null";
      }
      o << "]";
    }
    o << "],\"beruehrungen\":[";
    for (size_t i = 0; i < beruehrungen.size(); ++i) o << (i ? "," : "") << "[" << zahl(beruehrungen[i].first) << "," << beruehrungen[i].second << "]";
    o << "],\"tore\":[";
    for (size_t i = 0; i < tore.size(); ++i) {
      const Tor& g = tore[i];
      o << (i ? "," : "") << "{\"t\":" << zahl(g.t) << ",\"uhr\":" << g.uhr << ",\"team\":" << g.team << ",\"schuetze\":" << g.schuetze << ",\"vorlage\":" << g.vorlage << ",\"kmh\":" << g.kmh << ",\"hoehe\":" << g.hoehe << "}";
    }
    o << "],\"demos\":[";
    for (size_t i = 0; i < demos.size(); ++i) o << (i ? "," : "") << "[" << zahl(demos[i][0]) << "," << static_cast<int>(demos[i][1]) << "," << static_cast<int>(demos[i][2]) << "]";
    o << "]}\n";
    schreibe(ordner / (name + ".json"), o.str());
    protokoll(std::string(fertig ? "saved " : "saved unfinished ") + name + ", " + std::to_string(zeiten.size()) + " samples");
  }

  void abspielen(const std::string& pfad, float zeit) {
    if (gameWrapper->IsInOnlineGame() || (gameWrapper->IsInGame() && !gameWrapper->IsInReplay())) { protokoll("not opening a replay during a match"); return; }
    const std::wstring w = breit(pfad);
    std::error_code e;
    if (_wcsicmp(fs::path(w).extension().c_str(), L".replay") != 0 || !fs::is_regular_file(fs::path(w), e)) { protokoll("no replay at " + pfad); return; }
    protokoll("opening " + pfad + " at " + zahl(zeit));
    gameWrapper->PlayReplayFromTime(w, std::max(0.f, zeit));
  }

public:
  void onLoad() override {
    ordner = gameWrapper->GetDataFolder() / "ultimatereplays";
    std::error_code e; fs::create_directories(ordner, e);
    status();
    const auto befehl = [this](const char* n, const char* text, std::function<void(std::vector<std::string>)> f) {
      cvarManager->registerNotifier(n, [this, f](std::vector<std::string> w) { gameWrapper->Execute([f, w](GameWrapper*) { f(w); }); }, text, PERMISSION_ALL);
    };
    befehl("ultimatereplays_arm", "Record the next match under this name (RL Hub Ultimate). - disarms.", [this](std::vector<std::string> w) {
      if (w.size() < 2 || w[1] == "-") { token.clear(); protokoll("disarmed"); return; }
      if (!gutesToken(w[1])) { protokoll("refused a bad name"); return; }
      if (laeuft && w[1] == name) return; // the same game armed again, keep recording
      if (laeuft) beenden(false);
      token = w[1]; scharf = std::chrono::steady_clock::now();
      protokoll("armed " + token);
      beginnen();
    });
    befehl("ultimatereplays_play", "Open a replay at a time: ultimatereplays_play \"<path>\" <seconds>", [this](std::vector<std::string> w) {
      if (w.size() < 3) { protokoll("play needs a path and a time"); return; }
      float zeit = 0;
      try { zeit = std::stof(w[2]); } catch (...) { protokoll("play needs a time in seconds"); return; }
      abspielen(w[1], zeit);
    });
    befehl("ultimatereplays_status", "Writes status.json again.", [this](std::vector<std::string>) { status(); });
    gameWrapper->HookEventPost("Function GameEvent_Soccar_TA.Countdown.BeginState", [this](std::string) { beginnen(); });
    gameWrapper->HookEventPost("Function GameEvent_Soccar_TA.Active.StartRound", [this](std::string) { beginnen(); });
    gameWrapper->HookEventWithCallerPost<CarWrapper>("Function TAGame.Car_TA.OnHitBall", [this](CarWrapper c, void*, std::string) { beruehrt(c); });
    gameWrapper->HookEventWithCallerPost<CarWrapper>("Function TAGame.Car_TA.EventHitBall", [this](CarWrapper c, void*, std::string) { beruehrt(c); });
    gameWrapper->HookEventWithCallerPost<CarWrapper>("Function TAGame.Car_TA.EventDemolished", [this](CarWrapper c, void*, std::string) { demoliert(c); });
    gameWrapper->HookEventPost("Function TAGame.GameEvent_Soccar_TA.EventMatchEnded", [this](std::string) { if (laeuft) { probe(); beenden(true); } });
    gameWrapper->HookEvent("Function TAGame.GameEvent_Soccar_TA.Destroyed", [this](std::string) { beenden(false); });
    protokoll(std::string("loaded ") + VERSION);
  }

  void onUnload() override { beenden(false); }
};

BAKKESMOD_PLUGIN(UltimateReplays, "RL Hub Ultimate Replays", "1.0.0", PLUGINTYPE_FREEPLAY)
