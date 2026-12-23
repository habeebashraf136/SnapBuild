import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { SandboxLoader } from "./SandboxLoader.jsx";

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <SandboxLoader label="Connecting..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

