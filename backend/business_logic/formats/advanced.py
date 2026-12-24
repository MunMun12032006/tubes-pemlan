from dataclasses import replace

from business_logic.exceptions import InvalidInputError
from business_logic.formats.base import ITournamentFormat, MatchPlan
from business_logic.formats.implementations import RoundRobinFormat, SingleEliminationFormat


class DoubleEliminationFormat(ITournamentFormat):
    name = "double_elimination"

    def generate_matches(self, participant_ids: list[int]) -> list[MatchPlan]:
        wb = SingleEliminationFormat().generate_matches(participant_ids)
        k = max(p.round_number for p in wb)
        size = 2 ** k
        final = ("grand_final", 1, 1)
        plans = []
        for p in wb:
            r, m = p.round_number, p.match_number
            nxt = ("winners", r + 1, (m + 1) // 2) if r < k else final
            slot = (2 - m % 2) if r < k else 1
            if k == 1:
                loser, loser_slot = final, 2
            elif r == 1:
                loser, loser_slot = ("losers", 1, (m + 1) // 2), 2 - m % 2
            else:
                # urutan dibalik untuk mengurangi rematch
                loser, loser_slot = ("losers", 2 * r - 2, size // 2 ** r + 1 - m), 2
            plans.append(replace(p, bracket="winners", next_match_number=None, next_key=nxt,
                                 next_slot=slot, loser_key=loser, loser_slot=loser_slot))
        last = 2 * (k - 1)
        for j in range(1, last + 1):
            count = size // 2 ** ((j + 1) // 2 + 1)
            for m in range(1, count + 1):
                if j == last:
                    nxt, slot = final, 2
                elif j % 2:
                    nxt, slot = ("losers", j + 1, m), 1
                else:
                    nxt, slot = ("losers", j + 1, (m + 1) // 2), 2 - m % 2
                plans.append(MatchPlan(j, m, bracket="losers", next_key=nxt, next_slot=slot))
        plans.append(MatchPlan(1, 1, bracket="grand_final"))
        return plans


class SwissSystemFormat(ITournamentFormat):
    name = "swiss_system"

    @staticmethod
    def total_rounds(participant_count: int) -> int:
        return (participant_count - 1).bit_length()

    def generate_matches(self, participant_ids: list[int]) -> list[MatchPlan]:
        """Hanya ronde 1; ronde berikutnya dipasangkan sesuai klasemen."""
        n = len(participant_ids)
        if n < 2:
            raise InvalidInputError("Minimal 2 peserta untuk Swiss System")
        half = n // 2
        plans = [MatchPlan(1, i + 1, participant_ids[i], participant_ids[half + i],
                           bracket="swiss") for i in range(half)]
        if n % 2:
            plans.append(MatchPlan(1, half + 1, participant_ids[-1], None, bracket="swiss"))
        return plans


class MultistageFormat(ITournamentFormat):
    name = "multistage"

    def generate_matches(self, participant_ids: list[int]) -> list[MatchPlan]:
        """Fase grup; playoff dibuat setelah semua match grup selesai."""
        n = len(participant_ids)
        if n < 4:
            raise InvalidInputError("Minimal 4 peserta untuk Multistage")
        g = 1 << ((n // 3).bit_length() - 1) if n >= 6 else 1
        groups = [[] for _ in range(g)]
        for i, pid in enumerate(participant_ids):  # snake seeding
            row, col = divmod(i, g)
            groups[col if row % 2 == 0 else g - 1 - col].append(pid)
        plans, numbers = [], {}
        for group_no, members in enumerate(groups, start=1):
            for p in RoundRobinFormat().generate_matches(members):
                numbers[p.round_number] = numbers.get(p.round_number, 0) + 1
                plans.append(replace(p, match_number=numbers[p.round_number],
                                     bracket="group", group_no=group_no))
        return plans
