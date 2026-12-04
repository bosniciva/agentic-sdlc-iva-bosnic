"""Shared game constants (LEADERBOARD-BE-004.1 / LEADERBOARD-STORY-004 Decisions).

Point values and MAX_SCORE derivation
--------------------------------------
  PELLET_COUNT       = 240   standard pellets in the fixed maze layout
  POWER_PELLET_COUNT = 4     power pellets in the fixed maze layout

  PELLET_POINTS       = 10   per standard pellet
  POWER_PELLET_POINTS = 50   per power pellet
  GHOST_EAT_POINTS    = 200  per ghost eaten during a vulnerability window

  MAX_SCORE = PELLET_COUNT * PELLET_POINTS
            + POWER_PELLET_COUNT * POWER_PELLET_POINTS
            + POWER_PELLET_COUNT * 4 ghosts * GHOST_EAT_POINTS
            = 240 * 10 + 4 * 50 + 4 * 4 * 200
            = 2400 + 200 + 3200
            = 5800

Play time
---------
  MIN_PLAY_TIME_SECONDS = 30  a game shorter than 30 s is implausible
"""

PELLET_COUNT: int = 240
POWER_PELLET_COUNT: int = 4

PELLET_POINTS: int = 10
POWER_PELLET_POINTS: int = 50
GHOST_EAT_POINTS: int = 200

MAX_SCORE: int = (
    PELLET_COUNT * PELLET_POINTS
    + POWER_PELLET_COUNT * POWER_PELLET_POINTS
    + POWER_PELLET_COUNT * 4 * GHOST_EAT_POINTS
)  # = 5800

MIN_PLAY_TIME_SECONDS: int = 30
