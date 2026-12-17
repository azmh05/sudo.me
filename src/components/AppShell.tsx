// Page frame. Mac layout: a window with the left menu and the page. Widgets layout: the page on a
// wallpaper, with the dock at the bottom (see globals.css, "Layouts").
export function AppShell({ sidebar, topbar, children }: { sidebar: React.ReactNode; topbar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id="app-shell" className="min-h-dvh sm:flex">
      {sidebar}
      <div id="app-scroll" className="relative min-w-0 flex-1">
        <div id="app-topbar" className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-6 lg:px-10 lg:pt-5">{topbar}</div>
        <main className="@container relative mx-auto w-full max-w-[1240px] px-4 pb-32 pt-7 sm:px-6 lg:px-10 lg:pb-28 lg:pt-8 widgets:pb-44">{children}</main>
      </div>
    </div>
  );
}
