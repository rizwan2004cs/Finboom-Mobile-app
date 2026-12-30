// Feature Board: jot down ideas, move them to planned or done. Shared with the website.

import { useState } from "react"
import { Alert, RefreshControl } from "react-native"
import { Circle, CircleCheck, Lightbulb, Plus } from "lucide-react-native"
import { FilterChips } from "@/components/party-entry"
import { HeadingButton, Screen } from "@/components/screen"
import { EmptyState } from "@/components/ui/empty-state"
import { Field, Segmented, TextField } from "@/components/ui/field"
import { FormSheet } from "@/components/ui/form-sheet"
import { ItemCard } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useDeleteMutation, useInsertMutation, useUpdateMutation } from "@/hooks/use-offline-mutation"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { goBack } from "@/lib/go-back"
import type { FeatureIdea } from "@/lib/types"

type Status = FeatureIdea["status"]
const STATUSES: { value: Status; label: string }[] = [{ value: "idea", label: "Idea" }, { value: "planned", label: "Planned" }, { value: "done", label: "Done" }]

export default function FeaturesScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { triggerSync, status: sync } = useOffline()
  const [filter, setFilter] = useState<"all" | Status>("all")
  const [form, setForm] = useState<{ editing: FeatureIdea | null } | null>(null)
  const update = useUpdateMutation("feature_ideas")
  const del = useDeleteMutation("feature_ideas", { successMessage: "Idea deleted" })
  const { data: ideas = [], isPending: ideasPending } = useOfflineQuery<FeatureIdea>("feature_ideas", user?.id, { order: { column: "created_at", ascending: false } })

  const open = ideas.filter((i) => i.status !== "done").length
  const shown = filter === "all" ? ideas : ideas.filter((i) => i.status === filter)
  const confirmDelete = (i: FeatureIdea) =>
    Alert.alert("Delete this idea?", i.title, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => del.mutate(i.id) }])

  return (
    <>
      <Screen
        loading={ideasPending} skeleton="list"
        title="Feature Board"
        subtitle={ideas.length ? `${open} open idea${open === 1 ? "" : "s"} of ${ideas.length}` : "Jot down features you want to build later"}
        onBack={goBack}
        right={<HeadingButton Icon={Plus} label="Add idea" primary onPress={() => setForm({ editing: null })} />}
        refreshControl={<RefreshControl refreshing={sync === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        {ideas.length > 0 && (
          <FilterChips options={[{ id: "all", label: "All" }, { id: "idea", label: "Ideas" }, { id: "planned", label: "Planned" }, { id: "done", label: "Done" }]} value={filter} onChange={setFilter} />
        )}
        {shown.length === 0 && (
          <EmptyState icon={Lightbulb} title={ideas.length ? "Nothing here" : "No ideas yet"} subtitle={ideas.length ? "No ideas match this filter." : "Save feature ideas as they come to you."} />
        )}
        {shown.map((i) => {
          const done = i.status === "done"
          const Icon = done ? CircleCheck : Circle
          return (
            <ItemCard
              key={i.id}
              icon={
                <Pressable
                  onPress={() => update.mutate({ id: i.id, data: { status: done ? "idea" : "done", updated_at: new Date().toISOString() } })}
                  hitSlop={10}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  accessibilityLabel={`Mark ${i.title} ${done ? "not done" : "done"}`}
                >
                  <Icon size={20} color={done ? t.positive : t.inkFaint} strokeWidth={1.7} />
                </Pressable>
              }
              title={i.title}
              details={i.description ? [{ text: i.description }] : []}
              value={STATUSES.find((s) => s.value === i.status)?.label ?? ""}
              valueColor={t.inkMuted}
              onEdit={() => setForm({ editing: i })}
              onDelete={() => confirmDelete(i)}
            />
          )
        })}
      </Screen>
      {form && <IdeaForm editing={form.editing} onClose={() => setForm(null)} />}
    </>
  )
}

function IdeaForm({ editing, onClose }: { editing: FeatureIdea | null; onClose: () => void }) {
  const { user } = useUser()
  const insert = useInsertMutation("feature_ideas", { successMessage: "Idea saved" })
  const update = useUpdateMutation("feature_ideas", { successMessage: "Idea updated" })
  const [title, setTitle] = useState(editing?.title ?? "")
  const [description, setDescription] = useState(editing?.description ?? "")
  const [status, setStatus] = useState<Status>(editing?.status ?? "idea")
  const onSubmit = async () => {
    if (!user || !title.trim()) return
    const data = { title: title.trim(), description: description.trim() || null, status, updated_at: new Date().toISOString() }
    if (editing) await update.mutateAsync({ id: editing.id, data })
    else await insert.mutateAsync({ user_id: user.id, ...data })
    onClose()
  }
  return (
    <FormSheet visible onClose={onClose} title={editing ? "Edit Idea" : "Add Idea"} submitting={insert.isPending || update.isPending} submitDisabled={!title.trim()} onSubmit={onSubmit}>
      <Field label="Title"><TextField value={title} onChangeText={setTitle} placeholder="e.g. Dark mode for reports" /></Field>
      <Field label="Details (optional)"><TextField value={description} onChangeText={setDescription} placeholder="What should it do?" multiline /></Field>
      <Field label="Status"><Segmented options={STATUSES} value={status} onChange={setStatus} /></Field>
    </FormSheet>
  )
}
