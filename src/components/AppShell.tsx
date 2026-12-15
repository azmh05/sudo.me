// Page frame: left menu · top bar + page.
export function AppShell({ sidebar, topbar, children }: { sidebar: React.ReactNode; topbar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id="app-shell" className="min-h-dvh lg:flex">
      {sidebar}
      <div className="relative min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-6 lg:px-14 lg:pt-[30px]">{topbar}</div>
        <main className="@container relative mx-auto w-full max-w-[1240px] px-4 pb-32 pt-7 sm:px-6 lg:px-14 lg:pb-28 lg:pt-10">{children}</main>
      </div>
    </div>
  );
}
