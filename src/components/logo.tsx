import { cn } from "@/lib/utils";
import { MapPin } from "lucide-react";

const Logo = ({ className }: { className?: string }) => {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <MapPin className="h-full w-auto text-primary" />
    </div>
  );
};

export default Logo;
