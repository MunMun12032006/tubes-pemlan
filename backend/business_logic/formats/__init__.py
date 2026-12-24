from business_logic.exceptions import InvalidInputError
from business_logic.formats.advanced import (
    DoubleEliminationFormat,
    MultistageFormat,
    SwissSystemFormat,
)
from business_logic.formats.base import ITournamentFormat, MatchPlan  # noqa: F401
from business_logic.formats.implementations import (
    BattleRoyalePointsFormat,
    RoundRobinFormat,
    SingleEliminationFormat,
)

# Format baru cukup didaftarkan di sini, logika lain tidak diubah (OCP)
FORMAT_REGISTRY = {
    cls.name: cls
    for cls in (SingleEliminationFormat, RoundRobinFormat, BattleRoyalePointsFormat,
                DoubleEliminationFormat, SwissSystemFormat, MultistageFormat)
}


def get_format(name: str, **kwargs) -> ITournamentFormat:
    cls = FORMAT_REGISTRY.get(name)
    if cls is None:
        raise InvalidInputError(f"Format turnamen '{name}' tidak dikenal")
    if kwargs:
        return cls(**kwargs)
    return cls()