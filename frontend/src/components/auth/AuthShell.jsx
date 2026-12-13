import ThemeToggle from "../common/ThemeToggle";
import Card from "../ui/Card";

/** The centred card the login and callback pages sit in. */
export default function AuthShell({ children, className = "text-center" }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      <div className="absolute top-3 right-3 bg-gray-800 rounded-lg">
        <ThemeToggle />
      </div>
      <Card
        as="main"
        padding="p-6"
        className={`max-w-md w-full shadow-md ${className}`}
      >
        {children}
      </Card>
    </div>
  );
}
