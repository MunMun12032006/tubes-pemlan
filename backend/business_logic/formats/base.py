from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class MatchPlan:
    round_number: int
    match_number: int
    player1_id: int | None = None
    player2_id: int | None = None
    next_match_number: int | None = None  # nomor match di ronde berikutnya
    is_third_place: bool = False
    bracket: str | None = None  # winners/losers/grand_final/group/playoff
    group_no: int | None = None
    next_key: tuple | None = None  # (bracket, ronde, match) tujuan pemenang
    next_slot: int | None = None
    loser_key: tuple | None = None  # tujuan yang kalah (double elimination)
    loser_slot: int | None = None


class ITournamentFormat(ABC):
    name: str

    @abstractmethod
    def generate_matches(self, participant_ids: list[int]) -> list[MatchPlan]:
        """Kontrak: terima daftar id peserta, kembalikan rencana pertandingan."""