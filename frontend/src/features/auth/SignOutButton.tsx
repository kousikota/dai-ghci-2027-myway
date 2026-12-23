import { useSignOut } from "../../api/auth";

export function SignOutButton() {
  const signOut = useSignOut();
  return (
    <div className="sign-out">
      <button
        type="button"
        className="btn btn-quiet"
        onClick={() => signOut.mutate()}
        disabled={signOut.isPending}
      >
        {signOut.isPending ? "Signing out…" : "Sign out"}
      </button>
      {signOut.isError && (
        <p role="alert" className="form-error">
          {signOut.error.message}
        </p>
      )}
    </div>
  );
}
