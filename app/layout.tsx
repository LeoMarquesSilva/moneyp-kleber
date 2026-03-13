import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "SCR Consulta | SaaS",
  description: "Consulta SCR por CNPJ e mês — resultado consolidado em Excel",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn("font-sans", geist.variable)}>
      <body className="min-h-screen flex bg-[var(--bg)] text-[var(--text)] font-sans antialiased">
        <Sidebar />
        <main className="flex-1 min-w-0 pl-16 transition-[padding] duration-200 md:pl-20">
          {children}
        </main>
      </body>
    </html>
  );
}
