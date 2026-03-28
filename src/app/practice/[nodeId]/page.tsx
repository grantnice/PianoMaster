import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { PracticeClient } from "./practice-client";

interface Props {
  params: Promise<{ nodeId: string }>;
}

export default async function PracticePage({ params }: Props) {
  const { nodeId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch the skill node
  const { data: node } = await supabase
    .from("skill_nodes")
    .select("*")
    .eq("id", nodeId)
    .single();

  if (!node) redirect("/dashboard");

  // Fetch user progress for this node
  const { data: progress } = await supabase
    .from("user_progress")
    .select("*")
    .eq("user_id", user.id)
    .eq("node_id", nodeId)
    .single();

  // Fetch prerequisite nodes for display
  const { data: deps } = await supabase
    .from("node_dependencies")
    .select("prerequisite_id")
    .eq("target_id", nodeId);

  let prerequisites: { id: string; title: string; status: string }[] = [];
  if (deps?.length) {
    const prereqIds = deps.map((d) => d.prerequisite_id);
    const { data: prereqNodes } = await supabase
      .from("skill_nodes")
      .select("id, title")
      .in("id", prereqIds);

    const { data: prereqProgress } = await supabase
      .from("user_progress")
      .select("node_id, status")
      .eq("user_id", user.id)
      .in("node_id", prereqIds);

    prerequisites = (prereqNodes ?? []).map((pn) => ({
      id: pn.id,
      title: pn.title,
      status:
        (prereqProgress ?? []).find((pp) => pp.node_id === pn.id)?.status ??
        "Locked",
    }));
  }

  const isReview = progress?.status === "Needs_Review";

  return (
    <PracticeClient
      userId={user.id}
      node={node}
      progress={progress}
      prerequisites={prerequisites}
      isReview={isReview}
    />
  );
}
