from business_logic.exceptions import InvalidInputError
from business_logic.scoring.base import IScoringStrategy, ScoreEntry  # noqa: F401
from business_logic.scoring.strategies import (
    PlacementPointsScoring,
    RoundScoring,
    WinLossScoring,
)

SCORING_BUILDERS = {
    "win_loss": lambda game, allow_draw=False: WinLossScoring(allow_draw=allow_draw),
    "round_score": lambda game, allow_draw=False: RoundScoring(game.default_best_of, allow_draw=allow_draw),
    "battle_royale_points": lambda game, allow_draw=False: PlacementPointsScoring(game.points_config),
}


def get_scoring(scoring_type: str, game, allow_draw: bool = False) -> IScoringStrategy:
    builder = SCORING_BUILDERS.get(scoring_type)
    if builder is None:
        raise InvalidInputError(f"Tipe scoring '{scoring_type}' tidak dikenal")
    return builder(game, allow_draw=allow_draw)