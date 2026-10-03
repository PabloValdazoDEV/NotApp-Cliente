export default function AuthMessage({ message, success = false }) {
  if (!message) return null;
  return <p className={`notapp-auth-message ${success ? "success" : ""}`} role={success ? "status" : "alert"}>{message}</p>;
}
