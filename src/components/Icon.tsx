"use client";

import {
  Eye,
  Landmark,
  Newspaper,
  MessagesSquare,
  Video,
  FileText,
  CandlestickChart,
  Bitcoin,
  ShieldAlert,
  Flame,
  Crown,
  Network,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  Eye,
  Landmark,
  Newspaper,
  MessagesSquare,
  Video,
  FileText,
  CandlestickChart,
  Bitcoin,
  ShieldAlert,
  Flame,
  Crown,
  Network,
};

export function AgentIcon({
  name,
  className,
  size = 16,
}: {
  name: string;
  className?: string;
  size?: number;
}) {
  const Cmp = MAP[name] ?? Network;
  return <Cmp className={className} size={size} />;
}
