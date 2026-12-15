// RL Hub Ultimate: records career games for the page Replays, opens a replay at a moment and plays a highlights reel.
// Ultimate arms it over RCON before every career game (ultimatereplays_arm <token>). Without that it records nothing.
// Writes only into bakkesmod/data/ultimatereplays: status.json, protokoll.txt and one <token>.json per recorded match.
// Reads reel.json from there, which the add-on writes before ultimatereplays_reel.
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
#include <iterator>
#include <locale>
#include <optional>
#include <sstream>
#include <stdexcept>
#include <string>
#include <string_view>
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
#include "bakkesmod/wrappers/ReplayServerWrapper.h"
#pragma warning(pop)
#pragma comment(lib, "pluginsdk.lib")

namespace fs = std::filesystem;
static constexpr const char* VERSION = "1.2.0";
static constexpr float TAKT = 0.1f;           // one sample every 0.1 s
static constexpr float REEL_TAKT = 0.25f;     // the reel looks at the replay every 0.25 s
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
static double wand() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

// Reads the small JSON of reel.json. Throws on anything broken; the caller skips values of a wrong type with weg().
struct Leser {
  std::string_view s;
  size_t i = 0;
  char sieh() {
    while (i < s.size() && std::isspace(static_cast<unsigned char>(s[i]))) ++i;
    if (i >= s.size()) throw std::runtime_error("ends early");
    return s[i];
  }
  bool falls(char c) { if (sieh() != c) return false; ++i; return true; }
  void muss(char c) { if (!falls(c)) throw std::runtime_error(std::string("expected ") + c + " at " + std::to_string(i)); }
  std::string text() {
    muss('"');
    std::string r;
    std::wstring u; // \u escapes gather as UTF-16, so a pair of them becomes one character
    for (;;) {
      if (i >= s.size()) throw std::runtime_error("open string");
      const char c = s[i++];
      if (c == '\\' && i < s.size() && s[i] == 'u') {
        unsigned v = 0;
        const auto x = std::from_chars(s.data() + i + 1, s.data() + std::min(s.size(), i + 5), v, 16);
        if (x.ec != std::errc() || x.ptr != s.data() + i + 5) throw std::runtime_error("bad \\u");
        u += static_cast<wchar_t>(v); i += 5; continue;
      }
      if (!u.empty()) { r += utf8(u); u.clear(); }
      if (c == '"') return r;
      if (c != '\\') { r += c; continue; }
      if (i >= s.size()) throw std::runtime_error("open string");
      const char e = s[i++];
      r += e == 'n' ? '\n' : e == 't' ? '\t' : e == 'r' ? '\r' : e == 'b' ? '\b' : e == 'f' ? '\f' : e;
    }
  }
  double nummer() {
    sieh();
    const size_t a = i;
    while (i < s.size() && std::string_view("+-.0123456789eE").find(s[i]) != std::string_view::npos) ++i;
    double d = 0;
    const auto x = std::from_chars(s.data() + a, s.data() + i, d);
    if (x.ec != std::errc() || x.ptr != s.data() + i) throw std::runtime_error("bad number");
    return d;
  }
  void weg(int tiefe = 0) {
    if (tiefe > 32) throw std::runtime_error("too deep");
    const char c = sieh();
    if (c == '{') objekt([&](const std::string&) { weg(tiefe + 1); });
    else if (c == '[') liste([&] { weg(tiefe + 1); });
    else if (c == '"') text();
    else {
      const size_t a = i;
      while (i < s.size() && std::string_view(",]} \t\r\n").find(s[i]) == std::string_view::npos) ++i;
      if (i == a) throw std::runtime_error(std::string("unexpected ") + c);
    }
  }
  template <class F> void objekt(F f) { muss('{'); if (falls('}')) return; do { const std::string k = text(); muss(':'); f(k); } while (falls(',')); muss('}'); }
  template <class F> void liste(F f) { muss('['); if (falls(']')) return; do f(); while (falls(',')); muss(']'); }
};

struct Szene { std::string datei, zeile1, zeile2; double ab = -1, bis = -1, uhr = -1; }; // uhr: seconds left on the game clock, -1 if unknown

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

  // The highlights reel: the scenes of reel.json, one after another
  struct Reel {
    std::vector<Szene> szenen;
    size_t szene = 0;
    bool an = false, spielt = false;   // running; the current scene is playing (else its replay is still opening)
    bool neu = false, bewegt = false;  // the replay of the scene is there; the replay time moved during the scene
    std::uintptr_t alt = 0;            // the replay before opening, to tell a newly loaded one
    double befohlen = 0, da = 0, beginn = 0, letzteWand = 0, letzteT = -1, gelaufen = 0; // wall clock, except letzteT and gelaufen
    int matchTakte = 0, korrekturen = 0;
    double naechste = 0;               // wall clock of the next look at the game clock
  } reel;
  int reelLauf = 0;                  // goes up with every start and stop, so old timers stop

  // One replay opened by ultimatereplays_play, then found on the game clock
  struct Suche {
    bool an = false, neu = false;
    float ziel = -1;
    int versuche = 0;
    std::uintptr_t alt = 0;
    double seit = 0, da = 0, naechste = 0, letzteWand = 0;
  } suche;
  int sucheLauf = 0;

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

  bool imMatch() { return gameWrapper->IsInOnlineGame() || (gameWrapper->IsInGame() && !gameWrapper->IsInReplay()); }

  bool abspielen(const std::string& pfad, float zeit) {
    if (imMatch()) { protokoll("not opening a replay during a match"); return false; }
    const std::wstring w = breit(pfad);
    std::error_code e;
    if (_wcsicmp(fs::path(w).extension().c_str(), L".replay") != 0 || !fs::is_regular_file(fs::path(w), e)) { protokoll("no replay at " + pfad); return false; }
    protokoll("opening " + pfad + " at " + zahl(zeit));
    gameWrapper->PlayReplayFromTime(w, std::max(0.f, zeit));
    return true;
  }

  // The replay being watched: its address tells a newly loaded one from the one before, its time how far it has played.
  std::uintptr_t replayAdresse() {
    if (!gameWrapper->IsInReplay()) return 0;
    auto r = gameWrapper->GetGameEventAsReplay();
    return r.IsNull() ? 0 : r.memory_address;
  }
  double replayJetzt() {
    if (!gameWrapper->IsInReplay()) return -1;
    auto r = gameWrapper->GetGameEventAsReplay();
    if (r.IsNull()) return -1;
    const double t = r.GetReplayTimeElapsed();
    return std::isfinite(t) && t >= 0 ? t : -1;
  }

  // Moves the replay being watched towards a time on the game clock (seconds left). true when it is there or cannot get closer.
  // A jump forward by the difference never goes too far: the pauses after goals run replay time, not the clock. Backwards it aims 10 s early.
  bool uhrSuchen(float ziel) {
    auto r = gameWrapper->GetGameEventAsReplay();
    if (r.IsNull() || ziel < 0 || r.GetbOverTime()) return true;
    const float c = static_cast<float>(r.GetSecondsRemaining()), t = r.GetReplayTimeElapsed();
    if (!std::isfinite(t) || std::fabs(c - ziel) <= 1.f) return true;
    const float neu = c > ziel ? t + (c - ziel) : std::max(0.f, t - (ziel - c) - 10.f);
    protokoll("clock " + zahl(c) + " at " + zahl(t) + ", looking for " + zahl(ziel) + ", to " + zahl(neu));
    r.SkipToTime(neu);
    return false;
  }

  void sucheStart(float ziel) {
    const double w = wand();
    suche = Suche{}; suche.an = true; suche.ziel = ziel; suche.seit = suche.letzteWand = w; suche.alt = replayAdresse();
    const int l = ++sucheLauf;
    sucheTakt(l);
  }
  void sucheTakt(int l) {
    gameWrapper->SetTimeout([this, l](GameWrapper*) { if (!suche.an || l != sucheLauf) return; sucheSchritt(); sucheTakt(l); }, REEL_TAKT);
  }
  void sucheSchritt() {
    const double w = wand();
    if (w - suche.seit > 60) { suche.an = false; protokoll("play: the replay did not open"); return; }
    const std::uintptr_t a = replayAdresse();
    // Loaded like in the reel: out of a replay for a moment, another replay, or the game stood still while loading.
    suche.neu = suche.neu || a == 0 || a != suche.alt || w - suche.letzteWand > 1.0;
    suche.letzteWand = w;
    if (a == 0 || !(suche.neu || w - suche.seit > 20)) return;
    if (suche.da == 0) suche.da = w;
    if (w - suche.da < 1 || w < suche.naechste) return;
    if (uhrSuchen(suche.ziel) || ++suche.versuche >= 8) { suche.an = false; protokoll("play: at the clock after " + std::to_string(suche.versuche) + " jumps"); return; }
    suche.naechste = w + 0.75;
  }

  std::vector<Szene> reelLesen() {
    std::ifstream datei(ordner / "reel.json", std::ios::binary);
    if (!datei) throw std::runtime_error("missing");
    const std::string inhalt((std::istreambuf_iterator<char>(datei)), std::istreambuf_iterator<char>());
    Leser l{ inhalt };
    std::vector<Szene> szenen;
    l.objekt([&](const std::string& schluessel) {
      if (schluessel != "szenen" || l.sieh() != '[') { l.weg(); return; }
      l.liste([&] {
        Szene sz;
        if (l.sieh() != '{') l.weg();
        else l.objekt([&](const std::string& feld) {
          const char c = l.sieh();
          const bool zahlKommt = c == '-' || std::isdigit(static_cast<unsigned char>(c));
          if (c == '"' && feld == "datei") sz.datei = l.text();
          else if (c == '"' && feld == "zeile1") sz.zeile1 = l.text();
          else if (c == '"' && feld == "zeile2") sz.zeile2 = l.text();
          else if (zahlKommt && feld == "ab") sz.ab = std::max(0.0, l.nummer());
          else if (zahlKommt && feld == "bis") sz.bis = l.nummer();
          else if (zahlKommt && feld == "uhr") sz.uhr = l.nummer();
          else l.weg();
        });
        szenen.push_back(std::move(sz)); // broken ones too, so the protokoll can name them by number
      });
    });
    return szenen;
  }

  void reelStart() {
    if (imMatch()) { protokoll("not playing the reel during a match"); return; }
    std::vector<Szene> szenen, gute;
    try { szenen = reelLesen(); }
    catch (const std::exception& e) { protokoll(std::string("reel.json not usable: ") + e.what()); return; }
    catch (...) { protokoll("reel.json not usable"); return; }
    for (size_t n = 0; n < szenen.size(); ++n) {
      if (!szenen[n].datei.empty() && szenen[n].ab >= 0 && szenen[n].bis > szenen[n].ab) gute.push_back(std::move(szenen[n]));
      else protokoll("reel: scene " + std::to_string(n + 1) + " is broken, skipped");
    }
    if (gute.empty()) { protokoll("reel: no scenes"); return; }
    reelStopp("reel stopped for a new one");
    reel = Reel{}; reel.szenen = std::move(gute); reel.an = true; ++reelLauf;
    gameWrapper->RegisterDrawable([this](CanvasWrapper c) { reelZeichnen(c); });
    protokoll("reel of " + std::to_string(reel.szenen.size()) + " scenes");
    reelOeffnen(0);
    if (reel.an) reelTakt(reelLauf);
  }

  void reelStopp(const std::string& grund) {
    if (!reel.an) return;
    reel.an = reel.spielt = false; ++reelLauf;
    gameWrapper->UnregisterDrawables();
    protokoll(grund);
  }

  // Opens scene n, or the next one whose replay exists: a jump in time within the replay being watched, else the file is loaded.
  void reelOeffnen(size_t n) {
    const std::string vorher = reel.spielt ? reel.szenen[reel.szene].datei : std::string();
    reel.spielt = false;
    for (; n < reel.szenen.size(); ++n) {
      const Szene& s = reel.szenen[n];
      reel.szene = n; reel.neu = false; reel.da = 0; reel.korrekturen = 0; reel.naechste = 0;
      reel.befohlen = reel.letzteWand = wand(); reel.alt = replayAdresse();
      std::error_code e;
      if (!vorher.empty() && reel.alt != 0 && fs::equivalent(fs::path(breit(vorher)), fs::path(breit(s.datei)), e)) {
        protokoll("reel: jumping to " + zahl(s.ab));
        gameWrapper->GetGameEventAsReplay().SkipToTime(static_cast<float>(s.ab));
        reel.neu = true; // nothing to load
        return;
      }
      if (abspielen(s.datei, static_cast<float>(s.ab))) return;
    }
    reelStopp("reel finished");
  }

  void reelTakt(int l) {
    gameWrapper->SetTimeout([this, l](GameWrapper*) { if (!reel.an || l != reelLauf) return; reelSchritt(); reelTakt(l); }, REEL_TAKT);
  }

  void reelSchritt() {
    // Four looks in a row, so that a moment while a replay loads cannot pass for a match.
    reel.matchTakte = imMatch() ? reel.matchTakte + 1 : 0;
    if (reel.matchTakte >= 4) { reelStopp("reel stopped, a match started"); return; }
    const double w = wand();
    const Szene& s = reel.szenen[reel.szene];
    if (!reel.spielt) {
      // The replay of the scene is there when the game was out of a replay, has another one, or stood still while loading.
      const std::uintptr_t a = replayAdresse();
      reel.neu = reel.neu || a == 0 || a != reel.alt || w - reel.letzteWand > 1.0;
      reel.letzteWand = w;
      if (a != 0 && (reel.neu || w - reel.befohlen > 20)) {
        if (reel.da == 0) reel.da = w;
        // Found by the game clock when the scene knows it: the recorded time runs on during goal replays, the clock does not.
        if (s.uhr >= 0) {
          if (w - reel.da < 1 || w < reel.naechste) return;
          if (reel.korrekturen < 8 && !uhrSuchen(static_cast<float>(s.uhr))) { ++reel.korrekturen; reel.naechste = w + 0.75; return; }
          szeneBeginnt(w, replayJetzt());
          return;
        }
        // It plays once its time has reached the scene, or after 3 s when the time tells nothing.
        const double t = replayJetzt();
        if ((t >= s.ab - 2 && t < s.bis) || w - reel.da > 3) szeneBeginnt(w, t);
      } else if (w - reel.befohlen > 60) reelStopp("reel stopped, the replay did not open");
      return;
    }
    if (!gameWrapper->IsInReplay()) { reelStopp("reel stopped, the replay was left"); return; }
    // Played time from the replay time, so pauses and slow motion count right. Without a replay time the clock counts.
    const double t = replayJetzt(), dw = std::min(w - reel.letzteWand, 1.0);
    double dt = dw;
    if (t >= 0 && reel.letzteT >= 0) {
      dt = t - reel.letzteT;
      reel.bewegt = reel.bewegt || dt != 0;
      if (dt > 2 * dw + 0.1) dt = dw; // faster than double speed is a jump, not playing
    }
    reel.gelaufen += std::max(dt, 0.0);
    reel.letzteT = t; reel.letzteWand = w;
    // A replay time that never moves tells nothing either.
    const double gelaufen = !reel.bewegt && w - reel.beginn > 2 ? w - reel.beginn : reel.gelaufen;
    if (gelaufen < s.bis - s.ab) return;
    protokoll("reel: scene " + std::to_string(reel.szene + 1) + " done by the " + (reel.bewegt ? "replay time" : "clock"));
    reelOeffnen(reel.szene + 1);
  }

  void szeneBeginnt(double w, double t) {
    reel.spielt = true; reel.beginn = reel.letzteWand = w; reel.letzteT = t; reel.gelaufen = 0; reel.bewegt = false;
    protokoll("reel: scene " + std::to_string(reel.szene + 1) + " plays" + (t >= 0 ? " from " + zahl(t) : ", replay time unknown"));
  }

  // Bottom left over the game: a dark box with the small line in the accent colour and the big white one.
  void reelZeichnen(CanvasWrapper c) {
    if (!reel.an || !reel.spielt) return;
    const Szene& s = reel.szenen[reel.szene];
    if (s.zeile1.empty() && s.zeile2.empty()) return;
    const auto farbe = [&c](int r, int g, int b, int a) { c.SetColor(static_cast<char>(r), static_cast<char>(g), static_cast<char>(b), static_cast<char>(a)); };
    const float hoch = static_cast<float>(c.GetSize().Y), k = hoch / 1080.f, k1 = 1.6f * k, k2 = 2.6f * k, innen = 16 * k, luft = 6 * k;
    const Vector2F m1 = c.GetStringSize(s.zeile1, k1, k1), m2 = c.GetStringSize(s.zeile2, k2, k2);
    const float x = 40 * k, breite = std::max(m1.X, m2.X) + 2 * innen, h = m1.Y + luft + m2.Y + 2 * innen, y = hoch - 170 * k - h;
    farbe(8, 12, 18, 190);
    c.SetPosition(Vector2F{ x, y }); c.FillBox(Vector2F{ breite, h });
    farbe(0x24, 0xc6, 0xdc, 255);
    c.SetPosition(Vector2F{ x + innen, y + innen }); c.DrawString(s.zeile1, k1, k1);
    farbe(255, 255, 255, 255);
    c.SetPosition(Vector2F{ x + innen, y + innen + m1.Y + luft }); c.DrawString(s.zeile2, k2, k2);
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
    befehl("ultimatereplays_play", "Open a replay at a time: ultimatereplays_play \"<path>\" <seconds> [<seconds left on the game clock>]", [this](std::vector<std::string> w) {
      if (w.size() < 3) { protokoll("play needs a path and a time"); return; }
      float zeit = 0, uhr = -1;
      try { zeit = std::stof(w[2]); if (w.size() > 3) uhr = std::stof(w[3]); } catch (...) { protokoll("play needs times in seconds"); return; }
      if (!std::isfinite(zeit) || !std::isfinite(uhr)) { protokoll("play needs times in seconds"); return; }
      ++sucheLauf; suche.an = false;
      if (abspielen(w[1], zeit) && uhr >= 0) sucheStart(uhr);
    });
    befehl("ultimatereplays_reel", "Play the highlights in reel.json (RL Hub Ultimate). - stops.", [this](std::vector<std::string> w) {
      if (w.size() < 2) reelStart();
      else if (w[1] == "-") reelStopp("reel stopped");
      else protokoll("reel takes no argument, or - to stop");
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

  void onUnload() override { ++sucheLauf; suche.an = false; reelStopp("reel stopped, plugin unloaded"); beenden(false); }
};

BAKKESMOD_PLUGIN(UltimateReplays, "RL Hub Ultimate Replays", "1.2.0", PLUGINTYPE_FREEPLAY)
