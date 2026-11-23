"use client"

import * as React from "react"
import Image from "next/image"
import {
  ChevronDown,
  Clock,
  Info,
  ChevronRight,
  ChevronUp,
  CheckCircle2,
  MessageSquare,
  Pencil,
  Trash2
} from "lucide-react"
import { cn } from "@/lib/utils"
import DateTimePicker from "@/components/shared/date-time-picker"
import { motion, AnimatePresence } from "framer-motion"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Popover,
  PopoverContent, 
  PopoverTrigger, 
} from "@/components/ui/popover"
import { RichTextEditor } from "@/components/RichTextEditor"
import { format, parseISO, parse } from "date-fns"
import { tasksService } from "@/services/tasks"
import { serviceErrorText } from "@/lib/service-error"
import {
  TASK_PRIORITY_OPTIONS,
  TASK_QUEUE_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/field-configs/tasks"
import { activityCommentsService } from "@/services/activity-comments"
import { authService } from "@/services/auth"
import { ActivityComment, Profile } from "@/lib/types/crm"
import { toast } from "sonner"
import { useRealtime } from "@/hooks/use-realtime"
import { useAuth } from "@/hooks/use-auth"
import DOMPurify from "dompurify"
import { AssociationBadge } from "./AssociationBadge"
import { getBadgeClasses } from "@/lib/badge-colors"
import { displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

interface ActivityTaskCardProps extends CrmDisplayProps {
  id?: string
  version?: string
  ownerId?: string | null
  title: string
  description?: string
  assignedTo: string
  dueDate: string
  dueTime: string
  isExpanded?: boolean
  associations?: { name: string; type: string }[]
  onSuccess?: () => void
  initialTaskSubtype?: string
  initialPriority?: string
  initialQueue?: string
  initialReminder?: string
  initialRepeat?: boolean
  initialCompleted?: boolean
  compact?: boolean
}

export function ActivityTaskCard({
  id = "",
  version,
  ownerId = null,
  title: initialTitle,
  description = "",
  assignedTo,
  dueDate,
  dueTime,
  isExpanded: initialExpanded = true,
  associations = [],
  onSuccess,
  initialTaskSubtype = "To-do",
  initialPriority = "None",
  initialQueue = "None",
  initialReminder = "",
  initialRepeat = false,
  initialCompleted = false,
  compact = false,
  language,
}: ActivityTaskCardProps) {
  // `language` stays optional so the tickets, deals and preview screens keep the English card.
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  const [isExpanded, setIsExpanded] = React.useState(initialExpanded)
  const [editedTitle, setEditedTitle] = React.useState(initialTitle || "")
  const [editedNotes, setEditedNotes] = React.useState(description || "")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [editedDueDate, setEditedDueDate] = React.useState(dueDate)

  // Local state for dropdowns — initialized from persisted props
  const [taskType, setTaskType] = React.useState(initialTaskSubtype)
  const [priority, setPriority] = React.useState(initialPriority)
  const [queue, setQueue] = React.useState(initialQueue)
  const [reminder, setReminder] = React.useState(initialReminder)
  const [isRepeat, setIsRepeat] = React.useState(initialRepeat)

  const [editedDueTime, setEditedDueTime] = React.useState(dueTime)
  const [editedAssignedTo, setEditedAssignedTo] = React.useState(assignedTo)
  const [editedOwnerId, setEditedOwnerId] = React.useState<string | null>(ownerId ?? null)
  const [currentVersion, setCurrentVersion] = React.useState<string | undefined>(version)
  const [members, setMembers] = React.useState<Profile[]>([])
  const [isCompleted, setIsCompleted] = React.useState(initialCompleted)
  const [isEditing, setIsEditing] = React.useState(false)
  
  const [showComments, setShowComments] = React.useState(false);
  const [comments, setComments] = React.useState<ActivityComment[]>([]);
  const [newComment, setNewComment] = React.useState("");
  const [isSavingComment, setIsSavingComment] = React.useState(false);
  const [isLoadingComments, setIsLoadingComments] = React.useState(false);
  const [currentUser, setCurrentUser] = React.useState<Profile | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const { workspaceId } = useAuth();

  // Load current user and workspace members
  React.useEffect(() => {
    const loadUser = async () => {
      const { data } = await authService.getCurrentUser();
      if (data) setCurrentUser(data);
    };
    loadUser();
  }, []);

  React.useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    authService.listProfiles(workspaceId).then(({ data }) => {
      if (active && data) setMembers(data);
    }).catch(() => {});
    return () => { active = false };
  }, [workspaceId]);

  React.useEffect(() => {
    setCurrentVersion(version);
  }, [version]);

  React.useEffect(() => {
    setEditedOwnerId(ownerId ?? null);
  }, [ownerId]);

  const fetchComments = React.useCallback(async () => {
    if (!id) return;
    setIsLoadingComments(true);
    const { data, error } = await activityCommentsService.getByTarget(id, 'activity', workspaceId!);
    if (!error && data) {
      setComments(data);
    }
    setIsLoadingComments(false);
  }, [id, workspaceId]);

  // Real-time updates for comments on this specific task
  useRealtime(React.useCallback((payload: any) => {
    if (payload.type === 'comment' && payload.new && payload.new.target_id === id) {
      fetchComments();
    }
  }, [id, fetchComments]), ['activity_comments'], workspaceId);

  React.useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const commentEditorRef = React.useRef<HTMLDivElement>(null);

  const handleCommentSubmit = async () => {
    if (!newComment.trim() || isSavingComment || !id || !currentUser?.id) return;

    const payload = {
      content: newComment,
      target_id: id,
      target_type: 'activity' as const,
      author_id: currentUser.id
    };

    setIsSavingComment(true);
    try {
      const result = await activityCommentsService.create(payload, workspaceId!);
      const { data, error } = result;

      if (error) throw error;

      if (data) {
        const enrichedComment = {
          ...data,
          author: currentUser
        };
        setComments([...comments, enrichedComment as ActivityComment]);
        setNewComment("");
        if (commentEditorRef.current) commentEditorRef.current.innerHTML = "";
        toast.success(text("Comment added"));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : text("Unknown error")
      toast.error(text("Save failed: {message}", { message }));
    } finally {
      setIsSavingComment(false);
    }
  };
  
  const safeParseDate = (dateStr: string) => {
    if (!dateStr) return undefined
    try {
      // Try ISO first
      const parsedIso = parseISO(dateStr)
      if (!isNaN(parsedIso.getTime())) return parsedIso
      
      // Try common formats if ISO fails
      const formats = ["MM/dd/yyyy", "yyyy-MM-dd", "M/d/yyyy"]
      for (const f of formats) {
        const parsed = parse(dateStr, f, new Date())
        if (!isNaN(parsed.getTime())) return parsed
      }
      
      // Last resort: native Date
      const fallback = new Date(dateStr)
      if (!isNaN(fallback.getTime())) return fallback
    } catch (e) {
      console.error("Error parsing date:", dateStr, e)
    }
    return undefined
  }

  const formattedDateValue = React.useMemo(() => {
    const date = safeParseDate(editedDueDate)
    return date ? format(date, "MM/dd/yyyy") : displayText({ language }, "Select date")
  }, [editedDueDate, language])

  const taskEditorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setEditedTitle(initialTitle || "")
    setEditedNotes(description || "")
    setEditedDueDate(dueDate)
    setEditedDueTime(dueTime)
    setTaskType(initialTaskSubtype)
    setPriority(initialPriority)
    setQueue(initialQueue)
    setReminder(initialReminder)
    setIsRepeat(initialRepeat)
    setEditedAssignedTo(assignedTo)
    setIsCompleted(initialCompleted)
  }, [id, initialTitle, description, dueDate, dueTime, initialTaskSubtype, initialPriority, initialQueue, initialReminder, initialRepeat, assignedTo, initialCompleted])

  const hasChanges = 
    editedTitle !== (initialTitle || "") ||
    editedNotes !== (description || "") ||
    editedDueDate !== dueDate ||
    editedDueTime !== dueTime ||
    taskType !== initialTaskSubtype ||
    priority !== initialPriority ||
    queue !== initialQueue ||
    reminder !== initialReminder ||
    isRepeat !== initialRepeat ||
    editedAssignedTo !== assignedTo ||
    isCompleted !== initialCompleted;

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!id) {
      toast.error(text("Cannot save: Task ID is missing"));
      return;
    }
    if (!(editedTitle || "").trim()) {
      toast.error(text("Task title cannot be empty"));
      return;
    }
    setIsSubmitting(true)
    try {
      let ver = currentVersion
      if (!ver) {
        const fetched = await tasksService.getById(id)
        ver = fetched.data?.version
      }

      const res = await tasksService.update(id, {
        title: (editedTitle || "").trim(),
        description: (editedNotes || "").trim() || null,
        task_type: taskType,
        priority,
        queue,
        reminder: reminder || "none",
        repeat: isRepeat,
        owner_id: editedOwnerId,
        completed: isCompleted,
        ...(editedDueDate ? { due_date: editedDueDate.slice(0, 10), due_time: editedDueTime || null } : {}),
      }, ver)
      if (res.error) {
        toast.error(serviceErrorText(language ?? "en", res.error, text("Failed to update task")) || text("Failed to update task"))
        return
      }
      if (res.data?.version) setCurrentVersion(res.data.version)
      toast.success(text("Task updated"))
      setIsEditing(false)
      onSuccess?.()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update task"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleComplete = async () => {
    const newStatus = !isCompleted;
    setIsCompleted(newStatus);
    
    // Immediate persistence for completion toggle
    try {
      let ver = currentVersion
      if (!ver && id) {
        const fetched = await tasksService.getById(id)
        ver = fetched.data?.version
      }
      const res = await tasksService.update(id, { completed: newStatus }, ver)
      if (res.error) {
        toast.error(serviceErrorText(language ?? "en", res.error, text("Failed to update task status")) || text("Failed to update task status"))
        setIsCompleted(!newStatus)
        return
      }
      if (res.data?.version) setCurrentVersion(res.data.version)
      toast.success(newStatus ? text("Task completed") : text("Task reopened"));
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update task status"));
      setIsCompleted(!newStatus); // Revert on error
    }
  };

  const handleDelete = async () => {
    if (!id || isDeleting) return;
    if (!confirm(text("Are you sure you want to delete this task?"))) return;
    setIsDeleting(true);
    try {
      let ver = currentVersion
      if (!ver) {
        const fetched = await tasksService.getById(id)
        ver = fetched.data?.version
      }
      const { error } = await tasksService.delete(id, ver);
      if (error) {
        toast.error(serviceErrorText(language ?? "en", error, text("Failed to delete task")) || text("Failed to delete task"))
        return
      }
      toast.success(text("Task deleted"));
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to delete task"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="bg-background border border-border rounded-md overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 hover:bg-accent rounded transition-colors"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-foreground" />
            ) : (
              <ChevronRight className="w-4 h-4 text-foreground rtl:rotate-180" />
            )}
          </button>
          <div className="flex items-center gap-1.5 text-[14px] min-w-0">
            <span className="font-bold text-foreground shrink-0">{text("Task")}</span>
            <span className="text-foreground shrink-0">{text("assigned to")}</span>
            <span className="font-bold text-foreground hover:text-primary cursor-pointer truncate">{assignedTo}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setIsEditing(true)}
            className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
            title={text("Edit task")}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-destructive"
            title={text("Delete task")}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <span className="text-[14px] text-foreground opacity-80 truncate text-end">
            {text("Overdue: {date} at {time}", {
              date: safeParseDate(dueDate) ? format(safeParseDate(dueDate) as Date, "MM/dd/yyyy") : dueDate,
              time: dueTime,
            })}
          </span>
        </div>
      </div>

      {/* Task Content */}
      <div className="px-4 md:px-12 py-3">
        <div className="flex items-center gap-3 w-full">
          <button 
            type="button"
            onClick={handleToggleComplete}
            className="p-0 flex items-center justify-center shrink-0 transition-colors outline-none"
            title={isCompleted ? text("Mark as incomplete") : text("Mark as complete")}
          >
            <CheckCircle2
              className={cn(
                "w-7 h-7 transition-colors",
                isCompleted ? "text-primary fill-primary/10" : "text-destructive fill-primary-foreground"
              )}
              strokeWidth={1.75}
            />
          </button>
          {isEditing ? (
            <input
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              className="text-[15px] font-medium bg-transparent border-none outline-none focus:ring-0 p-0 w-full text-foreground"
              placeholder={text("Task title...")}
              autoFocus
            />
          ) : (
            <span className={cn(
              "text-[15px] font-medium w-full",
              isCompleted ? "text-muted-foreground line-through decoration-2" : "text-foreground"
            )}>
              {editedTitle || text("Untitled task")}
            </span>
          )}
        </div>
      </div>

      {/* Normal Mode - Read Only */}
      {!isEditing && isExpanded && (
        <div className="px-4 md:px-12 pb-3 pt-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">{text(taskType.toLowerCase().replace(/\s+/g, "_"))}</span>
            <span className={cn("text-[12px] px-2 py-0.5 rounded-full font-medium border", getBadgeClasses("task_priority", priority, "bordered"))}>{text(priority.toLowerCase())}</span>
            <span className="text-[12px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">{text(queue.toLowerCase())}</span>
            <span className="text-[12px] text-muted-foreground">•</span>
            <span className="text-[12px] text-muted-foreground">{text("Due {date} at {time}", { date: formattedDateValue, time: editedDueTime })}</span>
            <span className="text-[12px] text-muted-foreground">•</span>
            <span className="text-[12px] text-muted-foreground">{editedAssignedTo}</span>
          </div>
          {description && (
            <div className="mt-2 text-[13px] text-muted-foreground line-clamp-2" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(description) }} />
          )}
        </div>
      )}

      {/* Edit Mode - Full Form */}
      {isEditing && (
        <div className={cn("px-4 md:px-12 pb-6 pt-2", compact && "!px-3 !pb-4 !pt-2")}>
          {/* Task Type, Priority, Queue, Assigned to */}
          <div className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-4 pb-4 border-b border-border", compact && "!grid-cols-2 !gap-4 !mb-3 !pb-3")}>
            <div className="space-y-1.5">
              <label className={cn("text-[12px] font-bold text-muted-foreground", compact && "!text-[11px]")}>{text("Task type")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="w-full flex items-center justify-between py-2 px-3 bg-muted/50 hover:bg-border rounded-md border border-border transition-colors outline-none group">
                    <span className="text-[14px] font-bold text-foreground">{text(taskType)}</span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[180px] p-1 shadow-2xl border-border bg-background rounded-lg">
                  {TASK_TYPE_OPTIONS.map((opt) => (
                    <DropdownMenuItem 
                      key={opt.value} 
                      onClick={() => setTaskType(opt.value)}
                      className={cn(
                        "px-3 py-2 text-[14px] cursor-pointer rounded-md transition-colors",
                        taskType.toLowerCase() === opt.value ? "bg-muted/50 font-bold text-primary" : "text-foreground hover:bg-accent"
                      )}
                    >
                      {language === "ar" ? opt.labelAr : opt.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-bold text-muted-foreground">{text("Priority")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="w-full flex items-center gap-2 py-2 px-3 bg-muted/50 hover:bg-border rounded-md border border-border transition-colors outline-none group">
                    <div className={`w-2.5 h-2.5 rounded-full shadow-sm ${priority.toLowerCase() === 'high' ? 'bg-stage-orange' : priority.toLowerCase() === 'medium' ? 'bg-stage-amber' : 'bg-border'}`} />
                    <span className="text-[14px] font-bold text-foreground flex-1 text-start">{text(priority)}</span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[180px] p-1 shadow-2xl border-border bg-background rounded-lg">
                  {TASK_PRIORITY_OPTIONS.map((opt) => (
                    <DropdownMenuItem 
                      key={opt.value} 
                      onClick={() => setPriority(opt.value)} 
                      className={cn(
                        "px-3 py-2 text-[14px] cursor-pointer rounded-md transition-colors flex items-center gap-2",
                        priority.toLowerCase() === opt.value ? "bg-muted/50 font-bold text-primary" : "text-foreground hover:bg-accent"
                      )}
                    >
                       <div className={`w-2 h-2 rounded-full ${opt.value === 'high' ? 'bg-stage-orange' : opt.value === 'medium' ? 'bg-stage-amber' : 'bg-border'}`} />
                       {language === "ar" ? opt.labelAr : opt.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-bold text-muted-foreground">{text("Queue")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="w-full flex items-center justify-between py-2 px-3 bg-muted/50 hover:bg-border rounded-md border border-border transition-colors outline-none group">
                    <span className="text-[14px] font-bold text-foreground truncate flex-1 text-start">{text(queue)}</span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[180px] p-1 shadow-2xl border-border bg-background rounded-lg">
                  {TASK_QUEUE_OPTIONS.map((opt) => (
                    <DropdownMenuItem 
                      key={opt.value} 
                      onClick={() => setQueue(opt.value)}
                      className={cn(
                        "px-3 py-2 text-[14px] cursor-pointer rounded-md transition-colors",
                        queue.toLowerCase() === opt.value ? "bg-muted/50 font-bold text-primary" : "text-foreground hover:bg-accent"
                      )}
                    >
                      {language === "ar" ? opt.labelAr : opt.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-bold text-muted-foreground">{text("Assigned to")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="w-full flex items-center justify-between py-2 px-3 bg-muted/50 hover:bg-border rounded-md border border-border transition-colors outline-none group">
                    <span className="text-[14px] font-bold text-foreground truncate flex-1 text-start">{editedAssignedTo}</span>
                    <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[200px] p-1 shadow-2xl border-border bg-background rounded-lg">
                  <DropdownMenuItem
                    onClick={() => { setEditedOwnerId(null); setEditedAssignedTo(text("Unassigned")) }}
                    className={cn(
                      "px-3 py-2 text-[14px] cursor-pointer rounded-md transition-colors",
                      !editedOwnerId ? "bg-muted/50 font-bold text-primary" : "text-foreground hover:bg-accent"
                    )}
                  >
                    {text("Unassigned")}
                  </DropdownMenuItem>
                  {members.map((m) => {
                    const fullName = `${m.first_name || ""} ${m.last_name || ""}`.trim() || m.id
                    return (
                      <DropdownMenuItem
                        key={m.id}
                        onClick={() => { setEditedOwnerId(m.id); setEditedAssignedTo(fullName) }}
                        className={cn(
                          "px-3 py-2 text-[14px] cursor-pointer rounded-md transition-colors",
                          editedOwnerId === m.id ? "bg-muted/50 font-bold text-primary" : "text-foreground hover:bg-accent"
                        )}
                      >
                        {fullName}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Due Date, Reminder */}
          <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-8 mb-4 pb-4 border-b border-border", compact && "!gap-4 !mb-3 !pb-3")}>
            <div className="space-y-1.5">
              <label className={cn("text-[12px] font-bold text-muted-foreground", compact && "!text-[11px]")}>{text("Due date")}</label>
              <DateTimePicker
                value={editedDueDate && editedDueTime ? `${editedDueDate} ${editedDueTime}` : editedDueDate || ""}
                onChange={(val) => {
                  const parts = val.split(" ")
                  const dateStr = parts[0]
                  const timeStr = parts.slice(1).join(" ")
                  setEditedDueDate(dateStr)
                  setEditedDueTime(timeStr)
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className={cn("text-[12px] font-bold text-muted-foreground", compact && "!text-[11px]")}>{text("Reminder")}</label>
              <DateTimePicker
                value={reminder}
                onChange={setReminder}
                placeholder={text("No reminder")}
              />
            </div>

          </div>

          {/* Notes */}
          <div className={cn("space-y-1.5 mb-6", compact && "!mb-4")}>
            <label className={cn("text-[12px] font-bold text-muted-foreground", compact && "!text-[11px]")}>{text("Task notes")}</label>
            <div className="border border-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all rounded-lg overflow-hidden bg-background shadow-sm">
              <RichTextEditor
                ref={taskEditorRef}
                initialValue={editedNotes}
                onChange={setEditedNotes}
                placeholder={text("Start typing to add notes...")}
                className={cn("w-full min-h-[120px] text-[14px]", compact && "!min-h-[80px] !text-[12px]")}
              />
            </div>
            
            <div className="pt-2 flex items-center gap-3">
              <Button 
                type="button"
                className="h-8 px-4 text-[13px] bg-primary hover:bg-primary text-primary-foreground rounded"
                onClick={handleSave}
                disabled={isSubmitting || !(editedTitle || "").trim()}
              >
                {isSubmitting ? text("Saving...") : text("Save")}
              </Button>
              <div 
                className="text-[14px] font-bold text-primary hover:underline cursor-pointer" 
                role="button" tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditedTitle(initialTitle || ""); setEditedNotes(description || ""); setTaskType(initialTaskSubtype); setPriority(initialPriority); setQueue(initialQueue); setReminder(initialReminder); setEditedDueDate(dueDate); setEditedDueTime(dueTime); setIsRepeat(initialRepeat); setEditedAssignedTo(assignedTo); setIsCompleted(initialCompleted); setIsEditing(false) } }}
                onClick={() => {
                  setEditedTitle(initialTitle || "");
                  setEditedNotes(description || "");
                  setTaskType(initialTaskSubtype);
                  setPriority(initialPriority);
                  setQueue(initialQueue);
                  setReminder(initialReminder);
                  setEditedDueDate(dueDate);
                  setEditedDueTime(dueTime);
                  setIsRepeat(initialRepeat);
                  setEditedAssignedTo(assignedTo);
                  setIsCompleted(initialCompleted);
                  setIsEditing(false);
                }}
              >
                {text("Cancel")}
              </div>
            </div>
          </div>
        </div>
      )}

        {/* Footer - always visible when expanded */}
        {isExpanded && (
          <div className="px-4 md:px-12 pb-3 pt-0">
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <button
                onClick={() => setShowComments(!showComments)}
                className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {showComments ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <MessageSquare className="w-3 h-3" />
                {comments.length > 0
                  ? `${comments.length} ${text(comments.length === 1 ? "comment" : "comments")}`
                  : text("Add comment")}
              </button>
              <AssociationBadge associations={associations} />
            </div>

            <AnimatePresence>
              {showComments && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-6 space-y-6 overflow-hidden"
              >
                {/* Comments List */}
                {comments.length > 0 && (
                  <div className="space-y-4">
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[11px] font-bold text-primary shrink-0 overflow-hidden">
                          {comment.author?.avatar_url ? (
                            <Image src={comment.author.avatar_url} alt={`${comment.author?.first_name || ''} ${comment.author?.last_name || ''}'s avatar`} width={32} height={32} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            `${comment.author?.first_name?.[0] || 'U'}${comment.author?.last_name?.[0] || ''}`
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[13px] font-bold text-foreground">
                              {comment.author?.first_name} {comment.author?.last_name}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {new Date(comment.created_at).toLocaleString()}
                            </span>
                          </div>
                          <div 
                            className="text-[14px] text-foreground bg-background p-3 rounded-md border border-border shadow-xs rich-text-content"
                            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(comment.content) }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* New Comment */}
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-border flex items-center justify-center text-[11px] font-bold text-primary-foreground shrink-0">
                    {currentUser?.avatar_url ? (
                      <Image src={currentUser.avatar_url} alt={`${currentUser?.first_name || ''} ${currentUser?.last_name || ''}'s avatar`} width={32} height={32} className="w-full h-full rounded-full" />
                    ) : (
                      `${currentUser?.first_name?.[0] || 'V'}${currentUser?.last_name?.[0] || 'R'}`
                    )}
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="bg-background border border-border rounded-md shadow-sm overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
                      <RichTextEditor
                        ref={commentEditorRef}
                        initialValue={newComment}
                        onChange={setNewComment}
                        placeholder={text("Leave a comment and mention a teammate using @")}
                        className="w-full text-[14px] min-h-[100px]"
                      />
                    </div>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={handleCommentSubmit}
                        disabled={!newComment.trim() || isSavingComment}
                        className={cn(
                          "px-4 py-1.5 text-[13px] font-bold rounded transition-colors",
                          newComment.trim() && !isSavingComment
                            ? "bg-primary text-primary-foreground hover:bg-primary/10"
                            : "bg-border/40 text-muted-foreground cursor-not-allowed"
                        )}
                      >
                        {isSavingComment ? text("Saving...") : text("Comment")}
                      </button>
                      <button
                        onClick={() => { setShowComments(false); setNewComment(""); }}
                        className="text-[14px] font-bold text-primary hover:underline"
                      >
                        {text("Cancel")}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
              </AnimatePresence>
          </div>
        )}
    </div>
  )
}
