import { LampLoginToggle, LayoutPicker, ThemePicker } from "../ThemeToggle";

/** Layout, theme and lamp login. */
export function Appearance() {
  const row = "flex min-h-[54px] items-center gap-3 border-t border-line px-[18px] py-2.5 first:border-t-0";
  return (
    <>
      <section className="detail-box px-[18px] pb-[18px] pt-1.5" aria-label="Layout">
        <LayoutPicker />
      </section>
      <section className="detail-box mt-3">
        <div className={row}>
          <span className="flex-1 font-medium">Theme</span>
          <ThemePicker />
        </div>
        <div className={row}>
          <span className="flex-1">
            <span className="block font-medium">Lamp login</span>
            <span className="block text-[12.5px] text-muted">Pull the lamp&apos;s cord to show the password box</span>
          </span>
          <LampLoginToggle />
        </div>
      </section>
    </>
  );
}
