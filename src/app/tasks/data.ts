export interface Task {
  id: string
  title: string
  assignedTo: {
    name: string
    avatar?: string
  }
  dueDate: string
  type: "Call" | "Email" | "To-do"
  queue: string
  status: "Completed" | "Pending"
  priority?: "High" | "Medium" | "Low"
}

export const tasks: Task[] = []
