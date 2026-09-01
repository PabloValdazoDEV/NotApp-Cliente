import { GoogleLogin } from "@react-oauth/google";

const googleWebClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID;

export default function GoogleSignInButton({ onCredential, disabled = false }) {
  if (!googleWebClientId) return null;

  return (
    <div className={disabled ? "pointer-events-none opacity-50" : ""}>
      <GoogleLogin
        onSuccess={(response) => {
          if (response.credential) onCredential(response.credential);
        }}
        onError={() => onCredential(null)}
        theme="outline"
        size="large"
        text="continue_with"
        shape="rectangular"
        width="320"
      />
    </div>
  );
}
