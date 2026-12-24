class DashboardService:
    def __init__(self, stats_repo):
        self.stats = stats_repo

    def summary(self, organizer_id: int | None = None) -> dict:
        """organizer_id None = seluruh platform (admin)."""
        return {
            "users": self.stats.count_users() if organizer_id is None else None,
            "tournaments": self.stats.count_tournaments(organizer_id),
            "tournaments_by_status": self.stats.tournaments_by_status(organizer_id),
            "registrations": self.stats.count_registrations(organizer_id),
            "matches_by_status": self.stats.matches_by_status(organizer_id),
        }
