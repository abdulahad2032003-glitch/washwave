import { Link } from "wouter";
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full p-8 text-center">
      <p className="text-6xl font-bold text-muted-foreground/30">404</p>
      <p className="text-lg font-semibold mt-2">Page not found</p>
      <Link href="/"><a className="mt-4 text-sm text-primary underline">Back to Scan</a></Link>
    </div>
  );
}
