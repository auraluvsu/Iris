export type CardStatus = "urgent" | "pressing" | "lenient";
export type CardStage = "todo" | "inprogress" | "done";
export type Recurrence = "daily" | "weekly" | "monthly";

export interface Subcard {
  id: string;
  title: string;
  done: boolean;
}

export interface LinkItem {
  id: string;
  url: string;
  title: string;
}

export interface Card {
  id: string;
  title: string;
  desc: string;
  status: CardStatus;
  stage: CardStage;
  subcards: Subcard[];
  links: LinkItem[];
  dueDate: string;
  tags?: string[];
  /** When set, completing the card creates the next occurrence. */
  repeat?: Recurrence;
  /** ISO timestamp of when the card was moved to done. */
  completedAt?: string;
  archivedAt?: string;
}

export type ListType = "checkbox" | "bullet" | "numeric";

export interface ListItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskList {
  id: string;
  name: string;
  type: ListType;
  items: ListItem[];
}
