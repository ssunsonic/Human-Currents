// Admin page v3 integration notes
//
// 1. Add this import to app/admin/page.tsx:
//
// import AdminRouteStoryPreview from "@/components/admin/AdminRouteStoryPreview";
//
// 2. In your Stories tab layout, change:
//
// <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
//
// to:
//
// <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)_420px]">
//
// 3. Add this function inside AdminPage(), near saveStory():
//
// async function archiveSelectedStory() {
//   if (!storyDraft?.story_id) return;
//
//   const confirmed = window.confirm(
//     `Archive "${storyDraft.title}"? It will disappear from the public app but remain in the database.`
//   );
//
//   if (!confirmed) return;
//
//   setIsLoading(true);
//   setStatusMessage("Archiving story...");
//   setErrorMessage("");
//
//   try {
//     const response = await fetch("/api/admin/route-stories/archive", {
//       method: "POST",
//       headers: {
//         "content-type": "application/json",
//         ...getHeaders(),
//       },
//       body: JSON.stringify({
//         story_id: storyDraft.story_id,
//         status: "archived",
//       }),
//     });
//
//     const result = await response.json();
//
//     if (!response.ok) {
//       throw new Error(result.error || "Archive failed.");
//     }
//
//     const archivedStory = result.story as Story;
//
//     setStories((previous) =>
//       previous.map((story) =>
//         story.story_id === archivedStory.story_id ? archivedStory : story
//       )
//     );
//
//     selectStory(archivedStory);
//     setStatusMessage("Story archived. It is hidden from the public app.");
//   } catch (error) {
//     setErrorMessage(error instanceof Error ? error.message : "Unknown error.");
//     setStatusMessage("");
//   } finally {
//     setIsLoading(false);
//   }
// }
//
// 4. Add an Archive button next to Save story:
//
// <button
//   onClick={archiveSelectedStory}
//   disabled={isLoading || !storyDraft.story_id || storyDraft.status === "archived"}
//   className="rounded-2xl border border-red-400/20 px-5 py-3 text-sm text-red-200 disabled:opacity-50"
// >
//   Archive story
// </button>
//
// 5. At the end of the Stories tab grid, after the main editor <section>, add:
//
// <AdminRouteStoryPreview
//   story={{
//     ...storyDraft,
//     drivers: fromLines(driversText),
//     policy_turning_points: fromLines(policyText),
//   }}
//   driversText={driversText}
//   policyText={policyText}
//   sourceIdsText={storySourcesText}
// />
