// Pass-through: <html> lives in [locale]/layout.tsx so it can carry lang and dir.
// A root layout must still exist because app/not-found.tsx sits at the root.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return children;
}
