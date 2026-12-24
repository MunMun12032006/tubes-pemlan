"use client";

import { useParams } from "next/navigation";
import { TeamsView } from "@/components/TeamsView";

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  return <TeamsView key={id} initialTeamId={Number(id)} />;
}
