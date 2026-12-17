import { LampLoginToggle, LayoutPicker, ThemePicker } from "@/components/ThemeToggle";

export const metadata = { title: "Appearance" };

export default function AppearancePage() {
  return (
    <div className="max-w-[860px] space-y-[var(--gap)]">
      <section className="card p-5">
        <h2 className="title-section">Layout</h2>
        <p className="mt-0.5 text-[13px] text-muted">Switch any time. Your data stays the same.</p>
        <LayoutPicker />
      </section>
      <div className="grid gap-[var(--gap)] sm:grid-cols-2">
        <section className="card flex flex-wrap items-center gap-3 p-5">
          <div>
            <h2 className="title-section">Theme</h2>
            <p className="mt-0.5 text-[13px] text-muted">Dark, light, or follow your laptop</p>
          </div>
          <div className="ml-auto">
            <ThemePicker />
          </div>
        </section>
        <section className="card flex items-center gap-3 p-5">
          <div>
            <h2 className="title-section">Lamp login</h2>
            <p className="mt-0.5 text-[13px] text-muted">Pull the lamp&apos;s cord to show the password box</p>
          </div>
          <div className="ml-auto">
            <LampLoginToggle />
          </div>
        </section>
      </div>
    </div>
  );
}
