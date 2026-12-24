import { Frame } from "@/admin/Frame";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <Frame>{children}</Frame>;
}
