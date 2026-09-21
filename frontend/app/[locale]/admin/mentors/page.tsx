"use client";

import { useState } from "react";
import { UserCircle, FileText, Star } from "lucide-react";
import {
  archiveMentor,
  createMentor,
  fetchMentorHistory,
  fetchMentors,
  restoreMentor,
  updateMentor,
  uploadMentorAvatar,
  type ApiMentor,
  type MentorInput,
} from "@/app/lib/api";
import {
  btnPrimary,
  btnSecondary,
  ConfirmDialog,
  EditorForm,
  EditorShell,
  ErrorBox,
  Field,
  FormSection,
  HistoryList,
  inputClass,
  Loading,
  PageHeader,
  tableClass,
  Tag,
  tdClass,
  textareaClass,
  thClass,
  Toast,
  Toolbar,
} from "../ui";
import { useContentEditor, type ContentResource } from "../useContentEditor";

const resource: ContentResource<ApiMentor, MentorInput> = {
  fetchAll: ({ includeArchived }) => fetchMentors(includeArchived),
  create: (input) => createMentor(input).then((r) => r.mentor),
  update: (id, input) => updateMentor(id, input).then((r) => r.mentor),
  archive: (id, reason) => archiveMentor(id, reason).then((r) => r.mentor),
  restore: (id) => restoreMentor(id).then((r) => r.mentor),
  history: fetchMentorHistory,
  exportCsv: async () => new Blob(["id,name\n"], { type: "text/csv" }),
};

const emptyForm = (): MentorInput => ({
  name: "",
  role: "",
  organization: "",
  specialty: "",
  bio: "",
  available_sessions: "",
  avatar_url: "",
  sort_order: 0,
});

const formFrom = (m: ApiMentor): MentorInput => ({
  name: m.name,
  role: m.role,
  organization: m.organization ?? "",
  specialty: m.specialty ?? "",
  bio: m.bio ?? "",
  available_sessions: m.available_sessions ?? "",
  avatar_url: m.avatar_url ?? "",
  sort_order: m.sort_order,
});

const MENTOR_FIELDS: (keyof MentorInput)[] = [
  "name", "role", "organization", "specialty",
  "bio", "available_sessions", "avatar_url", "sort_order",
];

function validateMentor(v: MentorInput): Partial<Record<keyof MentorInput, string>> {
  const e: Partial<Record<keyof MentorInput, string>> = {};
  if (!v.name?.trim()) e.name = "Full name is required.";
  if (!v.role?.trim()) e.role = "Role / title is required.";
  return e;
}

function MentorEditor({
  initial,
  isCreate,
  busy,
  error,
  onSubmit,
  onCancel,
  onDirtyChange,
}: {
  initial: MentorInput;
  isCreate: boolean;
  busy: boolean;
  error: string;
  onSubmit: (input: MentorInput, opts?: { keepCreating?: boolean }) => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  return (
    <EditorForm<MentorInput>
      key={isCreate ? "create" : initial.name}
      initial={initial}
      fields={MENTOR_FIELDS}
      create={isCreate}
      validate={validateMentor}
      onSubmit={onSubmit}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
      busy={busy}
      error={error}
      submitLabel={isCreate ? "Add mentor" : "Save changes"}
      submitAnotherLabel="Save and add another"
    >
      {({ value, set, errors }) => (
        <>
          <FormSection
            title="Identity"
            id="m-identity"
            icon={<UserCircle className="h-4 w-4 text-sky-deep" />}
            empty={[!value.organization?.trim(), !value.specialty?.trim()].filter(Boolean).length}
          >
            <Field label="Full Name" htmlFor="m-name" className="sm:col-span-2" error={errors.name} required>
              <input
                id="m-name"
                className={inputClass}
                value={value.name ?? ""}
                onChange={(e) => set({ name: e.target.value })}
                required
                maxLength={200}
                placeholder="e.g. Mr. Thearith"
                autoFocus
              />
            </Field>
            <Field label="Role / Title" htmlFor="m-role" error={errors.role} required>
              <input
                id="m-role"
                className={inputClass}
                value={value.role ?? ""}
                onChange={(e) => set({ role: e.target.value })}
                required
                placeholder="e.g. Academic Advisor, Tech Industry Mentor"
              />
            </Field>
            <Field label="Organization" htmlFor="m-org">
              <input
                id="m-org"
                className={inputClass}
                value={value.organization ?? ""}
                onChange={(e) => set({ organization: e.target.value })}
                placeholder="e.g. National Higher Education Council"
              />
            </Field>
            <Field label="Specialty / Focus Area" htmlFor="m-specialty" className="sm:col-span-2">
              <input
                id="m-specialty"
                className={inputClass}
                value={value.specialty ?? ""}
                onChange={(e) => set({ specialty: e.target.value })}
                placeholder="e.g. STEM and Digital Curriculum, Software Engineering and Startup Career"
              />
            </Field>
          </FormSection>

          <FormSection
            title="Bio and Availability"
            id="m-bio"
            icon={<FileText className="h-4 w-4 text-sky-deep" />}
            empty={!value.bio?.trim() ? 1 : 0}
          >
            <Field label="Short Bio" htmlFor="m-bio-text" className="sm:col-span-2">
              <textarea
                id="m-bio-text"
                className={textareaClass}
                rows={3}
                value={value.bio ?? ""}
                onChange={(e) => set({ bio: e.target.value })}
                placeholder="Brief description of what this mentor helps students with..."
              />
            </Field>
            <Field label="Available Sessions" htmlFor="m-sessions" hint="Shown on the public opportunities page.">
              <input
                id="m-sessions"
                className={inputClass}
                value={value.available_sessions ?? ""}
                onChange={(e) => set({ available_sessions: e.target.value })}
                placeholder="e.g. 3 slots open this week"
              />
            </Field>
            <Field label="Display Order" htmlFor="m-order" hint="Lower number = shown first.">
              <input
                id="m-order"
                type="number"
                min={0}
                className={inputClass}
                value={value.sort_order ?? 0}
                onChange={(e) => set({ sort_order: parseInt(e.target.value) || 0 })}
              />
            </Field>
          </FormSection>

          <FormSection
            title="Avatar"
            id="m-avatar"
            icon={<Star className="h-4 w-4 text-sky-deep" />}
            empty={0}
          >
            <div className="sm:col-span-2 flex flex-col sm:flex-row gap-6 items-start mt-2">
              <div
                className={`relative group flex-shrink-0 flex items-center justify-center w-32 h-32 rounded-full border-2 overflow-hidden transition-all ${
                  isDragging ? "border-sky-deep bg-sky-50 shadow-md" : "border-gray-200 border-dashed hover:border-gray-300 bg-gray-50"
                }`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (!file) return;
                  if (!file.type.startsWith("image/")) {
                    setUploadError("Please upload a valid image file.");
                    return;
                  }
                  
                  setIsUploading(true);
                  setUploadError("");
                  try {
                    const res = await uploadMentorAvatar(file);
                    set({ avatar_url: res.url });
                  } catch (err: any) {
                    setUploadError(err.message || "Failed to upload image");
                  } finally {
                    setIsUploading(false);
                  }
                }}
              >
                {value.avatar_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={value.avatar_url}
                    alt="Mentor avatar"
                    className="w-full h-full object-cover object-top"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <UserCircle className="w-16 h-16 text-gray-300" />
                )}
                
                <div className={`absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white opacity-0 ${isDragging ? 'opacity-100' : 'group-hover:opacity-100'} transition-opacity pointer-events-none`}>
                  {isUploading ? (
                    <span className="text-xs font-medium animate-pulse">Uploading...</span>
                  ) : (
                    <span className="text-xs font-medium px-2 text-center">Drop image to upload</span>
                  )}
                </div>
              </div>

              <div className="flex-grow space-y-4 w-full">
                <div>
                  <label htmlFor="m-avatar-upload" className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-sky-deep focus:ring-offset-2 cursor-pointer transition-colors disabled:opacity-50">
                    <input
                      id="m-avatar-upload"
                      type="file"
                      className="sr-only"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                      disabled={isUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setIsUploading(true);
                        setUploadError("");
                        try {
                          const res = await uploadMentorAvatar(file);
                          set({ avatar_url: res.url });
                        } catch (err: any) {
                          setUploadError(err.message || "Failed to upload image");
                        } finally {
                          setIsUploading(false);
                        }
                      }}
                    />
                    {isUploading ? "Uploading..." : "Upload New Avatar"}
                  </label>
                  {uploadError && <p className="text-sm text-red-500 mt-2">{uploadError}</p>}
                </div>

                <Field
                  label="Or Provide Image URL"
                  htmlFor="m-avatar-url"
                  hint="Paste a direct URL to the image"
                >
                  <input
                    id="m-avatar-url"
                    className={inputClass}
                    value={value.avatar_url ?? ""}
                    onChange={(e) => set({ avatar_url: e.target.value })}
                    placeholder="https://example.com/image.jpg or /images/mentors/mentor-1.jpg"
                  />
                </Field>
              </div>
            </div>
          </FormSection>
        </>
      )}
    </EditorForm>
  );
}

export default function AdminMentorsPage() {
  const editor = useContentEditor({ resource });
  const [query, setQuery] = useState("");
  const [formDirty, setFormDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [createKey, setCreateKey] = useState(0);

  if (editor.loading) return <Loading />;
  if (editor.error) return <ErrorBox message={editor.error} onRetry={editor.reload} />;

  const q = query.trim().toLowerCase();
  const visible = editor.rows.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      (m.role ?? "").toLowerCase().includes(q) ||
      (m.specialty ?? "").toLowerCase().includes(q)
  );

  const handleCreate = () => {
    if (formDirty) {
      setConfirmDiscard(true);
    } else {
      setCreateKey((k) => k + 1);
      editor.startCreate();
    }
  };

  const handleBack = () => {
    if (formDirty) {
      setConfirmDiscard(true);
    } else {
      editor.closeForm();
    }
  };

  return (
    <>
      <PageHeader title="Mentors" aside="Add, edit, or archive mentors shown on the Opportunities page" />

      <Toolbar>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search mentors"
          className={`${inputClass} w-64`}
          aria-label="Search mentors"
        />
        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-bold text-gray-body">
            <input
              type="checkbox"
              checked={editor.includeArchived}
              onChange={(e) => editor.setIncludeArchived(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-sky/40 accent-sky-deep"
            />
            Show archived
          </label>
          <button type="button" onClick={handleCreate} className={btnPrimary}>
            Add mentor
          </button>
        </div>
      </Toolbar>

      {editor.mode === "create" || (editor.mode === "edit" && editor.selected) ? (
        <EditorShell
          backLabel="mentors"
          onBack={handleBack}
          title={
            editor.mode === "create"
              ? "New mentor"
              : editor.selected?.name ?? `#${editor.selected?.id}`
          }
          id={editor.mode === "edit" ? editor.selected?.id : undefined}
          tag={
            editor.mode === "edit" && editor.selected ? (
              editor.selected.archived_at ? <Tag tone="neutral">Archived</Tag> : <Tag tone="green">Live</Tag>
            ) : undefined
          }
        >
          <MentorEditor
            key={editor.mode === "create" ? `create-${createKey}` : editor.selected!.id}
            initial={editor.mode === "create" ? emptyForm() : formFrom(editor.selected!)}
            isCreate={editor.mode === "create"}
            busy={editor.busy}
            error={editor.formError}
            onSubmit={editor.save}
            onCancel={editor.closeForm}
            onDirtyChange={setFormDirty}
          />
        </EditorShell>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] items-start">
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Mentor</th>
                  <th className={`${thClass} w-48`}>Role</th>
                  <th className={`${thClass} w-56`}>Specialty</th>
                  <th className={`${thClass} w-40`}>Availability</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => editor.open(m)}
                    className={`cursor-pointer transition-colors ${
                      editor.selected?.id === m.id
                        ? "bg-sky/10 dark:bg-sky/15"
                        : "hover:bg-powder/60 dark:hover:bg-white/5"
                    }`}
                  >
                    <td className={`${tdClass} max-w-0`}>
                      <div className="flex items-center gap-2.5">
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.avatar_url}
                            alt={m.name}
                            className="h-9 w-9 shrink-0 rounded-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky/10 text-xs font-bold text-sky-deep">
                            {m.name.charAt(0)}
                          </span>
                        )}
                        <div>
                          <p className="font-bold text-blue-ink truncate">{m.name}</p>
                          <p className="text-xs text-gray-soft truncate">{m.organization}</p>
                        </div>
                        {m.archived_at && <Tag tone="neutral">Archived</Tag>}
                      </div>
                    </td>
                    <td className={`${tdClass} text-xs`}>{m.role}</td>
                    <td className={`${tdClass} text-xs text-gray-body`}>
                      {m.specialty ?? <span className="text-amber-700 font-bold">Not set</span>}
                    </td>
                    <td className={`${tdClass} text-xs`}>
                      {m.available_sessions ?? <span className="text-gray-soft">—</span>}
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-sm text-gray-soft">
                      No mentors found. Click &ldquo;Add mentor&rdquo; to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {editor.selected ? (
            <aside className="rounded-lg border border-sky/15 bg-white xl:sticky xl:top-20" aria-label="Mentor detail">
              <header className="border-b border-sky/15 px-4 pt-4 pb-3">
                <div className="flex items-center gap-3">
                  {editor.selected.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editor.selected.avatar_url}
                      alt={editor.selected.name}
                      className="h-12 w-12 rounded-full object-cover object-top border border-sky/20"
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky/10 text-base font-bold text-sky-deep">
                      {editor.selected.name.charAt(0)}
                    </span>
                  )}
                  <div>
                    <p className="tabular-nums text-xs text-gray-soft">#{editor.selected.id}</p>
                    <h2 className="mt-0.5 text-base font-extrabold leading-snug">{editor.selected.name}</h2>
                    <p className="mt-0.5 text-xs text-gray-soft">{editor.selected.role}</p>
                  </div>
                </div>
              </header>
              <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 border-b border-sky/15 px-4 py-3 text-sm">
                <dt className="text-gray-soft">Status</dt>
                <dd>{editor.selected.archived_at ? <Tag tone="neutral">Archived</Tag> : <Tag tone="green">Live</Tag>}</dd>
                <dt className="text-gray-soft">Organization</dt>
                <dd className="text-xs">{editor.selected.organization ?? <span className="text-gray-soft">—</span>}</dd>
                <dt className="text-gray-soft">Specialty</dt>
                <dd className="text-xs">{editor.selected.specialty ?? <span className="text-gray-soft">—</span>}</dd>
                <dt className="text-gray-soft">Availability</dt>
                <dd className="text-xs">{editor.selected.available_sessions ?? <span className="text-gray-soft">—</span>}</dd>
                <dt className="text-gray-soft">Sort order</dt>
                <dd className="text-xs">{editor.selected.sort_order}</dd>
              </dl>

              <div className="flex flex-wrap gap-2 px-4 py-3">
                <button type="button" onClick={editor.startEdit} className={btnPrimary}>
                  Edit
                </button>
                {editor.selected.archived_at ? (
                  <button
                    type="button"
                    onClick={() => editor.doRestore(editor.selected!)}
                    disabled={editor.busy}
                    className={btnSecondary}
                  >
                    Restore
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      editor.setArchiveReason("");
                      editor.setConfirmArchive(editor.selected);
                    }}
                    className={btnSecondary}
                  >
                    Archive
                  </button>
                )}
              </div>

              <details className="border-t border-sky/15" open>
                <summary className="cursor-pointer px-4 py-2.5 text-xs font-bold text-blue-ink">History</summary>
                <HistoryList entries={editor.history} />
              </details>
            </aside>
          ) : (
            <aside className="rounded-lg border border-dashed border-sky/25 bg-white/60 p-6 text-sm text-gray-soft">
              Select a mentor to edit, or add a new one.
            </aside>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(editor.confirmArchive)}
        title="Archive this mentor?"
        description="They disappear from the public site but are kept — history stays and you can restore them."
        confirmLabel="Archive"
        busy={editor.busy}
        onConfirm={editor.doArchive}
        onCancel={() => editor.setConfirmArchive(null)}
      >
        <Field label="Reason (optional)" htmlFor="mentor-archive-reason">
          <input
            id="mentor-archive-reason"
            className={inputClass}
            value={editor.archiveReason}
            onChange={(e) => editor.setArchiveReason(e.target.value)}
            placeholder="e.g. no longer available"
          />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard unsaved changes?"
        description="You have unsaved edits. If you leave now they will be lost."
        confirmLabel="Discard"
        onConfirm={() => {
          setConfirmDiscard(false);
          setFormDirty(false);
          editor.closeForm();
        }}
        onCancel={() => setConfirmDiscard(false)}
      />

      {editor.notice && <Toast message={editor.notice} />}
    </>
  );
}
