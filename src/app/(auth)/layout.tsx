import { Brand, BrandMark } from "@/components/Brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark large />
          <h1 className="mt-5"><Brand large /></h1>
        </div>
        {children}
        <p className="mt-8 text-center text-[12px] text-muted">Private system · only you can access this</p>
      </div>
    </main>
  );
}
