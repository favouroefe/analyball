// SAMPLE DATA: a fictional league. These clubs, players and numbers are made up
// for building the UI before the real API integration (Phase 3). They are kept
// internally consistent (wins = losses across the league, goals for = goals
// against) so the analytics code behaves as it would on real data.

import type {
  DataSource,
  MatchResult,
  Player,
  Team,
  TeamRecord,
} from "@/types/football";

export const sampleSource: DataSource = {
  kind: "sample",
  label: "Sample League (fictional)",
  updatedAt: "2026-12-20",
};

export const sampleRound = 14;

export const sampleTeams: Team[] = [
  { id: "nbr", name: "Northbridge FC", shortName: "NBR" },
  { id: "hbc", name: "Harbour City", shortName: "HBC" },
  { id: "kmu", name: "Kingsmoor United", shortName: "KMU" },
  { id: "asr", name: "Ashford Rovers", shortName: "ASR" },
  { id: "rva", name: "Riverside Athletic", shortName: "RVA" },
  { id: "wgt", name: "Westgate Town", shortName: "WGT" },
  { id: "efw", name: "Eastfield Wanderers", shortName: "EFW" },
  { id: "mba", name: "Millbrook Albion", shortName: "MBA" },
];

// Deliberately not in table order: sorting is the analytics layer's job.
export const sampleRecords: TeamRecord[] = [
  { teamId: "asr", won: 6, drawn: 3, lost: 5, goalsFor: 20, goalsAgainst: 19, form: ["L", "W", "D", "W", "W"] },
  { teamId: "mba", won: 2, drawn: 2, lost: 10, goalsFor: 11, goalsAgainst: 26, form: ["L", "L", "D", "L", "L"] },
  { teamId: "nbr", won: 10, drawn: 2, lost: 2, goalsFor: 31, goalsAgainst: 12, form: ["W", "W", "D", "W", "W"] },
  { teamId: "rva", won: 5, drawn: 3, lost: 6, goalsFor: 18, goalsAgainst: 21, form: ["D", "W", "L", "W", "L"] },
  { teamId: "hbc", won: 9, drawn: 2, lost: 3, goalsFor: 27, goalsAgainst: 15, form: ["W", "L", "W", "W", "D"] },
  { teamId: "efw", won: 3, drawn: 3, lost: 8, goalsFor: 13, goalsAgainst: 23, form: ["L", "D", "L", "L", "W"] },
  { teamId: "kmu", won: 7, drawn: 3, lost: 4, goalsFor: 22, goalsAgainst: 17, form: ["D", "W", "W", "L", "D"] },
  { teamId: "wgt", won: 4, drawn: 2, lost: 8, goalsFor: 15, goalsAgainst: 24, form: ["L", "L", "W", "D", "L"] },
];

/** Results of the latest round (matches each team's last form entry). */
export const sampleLatestResults: MatchResult[] = [
  { id: "r14-1", homeTeamId: "nbr", awayTeamId: "wgt", homeGoals: 2, awayGoals: 1 },
  { id: "r14-2", homeTeamId: "hbc", awayTeamId: "kmu", homeGoals: 1, awayGoals: 1 },
  { id: "r14-3", homeTeamId: "asr", awayTeamId: "mba", homeGoals: 3, awayGoals: 0 },
  { id: "r14-4", homeTeamId: "rva", awayTeamId: "efw", homeGoals: 0, awayGoals: 1 },
];

export const samplePlayers: Player[] = [
  { id: "p1", name: "Tomas Reyes", teamId: "nbr", position: "FW", appearances: 14, minutesPlayed: 1180, goals: 12, assists: 3 },
  { id: "p2", name: "Kofi Mensah", teamId: "hbc", position: "FW", appearances: 13, minutesPlayed: 1050, goals: 9, assists: 4 },
  { id: "p3", name: "Daniel Hart", teamId: "kmu", position: "MF", appearances: 14, minutesPlayed: 1220, goals: 6, assists: 7 },
  { id: "p4", name: "Luca Bianchi", teamId: "nbr", position: "MF", appearances: 14, minutesPlayed: 1160, goals: 5, assists: 8 },
  { id: "p5", name: "Sami Okafor", teamId: "asr", position: "FW", appearances: 12, minutesPlayed: 890, goals: 8, assists: 2 },
  { id: "p6", name: "Jonas Weber", teamId: "rva", position: "FW", appearances: 14, minutesPlayed: 1240, goals: 7, assists: 1 },
  // Super-sub: a huge per-90 rate from very few minutes. Tests our minimum-minutes rule.
  { id: "p7", name: "Ellis Grant", teamId: "hbc", position: "FW", appearances: 9, minutesPlayed: 210, goals: 3, assists: 0 },
  { id: "p8", name: "Marco Silva", teamId: "wgt", position: "MF", appearances: 13, minutesPlayed: 1100, goals: 4, assists: 5 },
];
