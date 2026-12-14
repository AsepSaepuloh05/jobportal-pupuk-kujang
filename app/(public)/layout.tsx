import Navbar from "../components/navbar";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7faf8]">

      <Navbar />

      <main className="flex flex-1 flex-col">
        {children}
      </main>

    </div>
  );
}