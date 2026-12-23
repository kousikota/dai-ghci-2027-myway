import { useHealth } from "../api/health";

export function ApiStatus() {
  const health = useHealth();

  if (health.isPending) {
    return <p role="status">Checking connection…</p>;
  }

  if (health.isError) {
    return (
      <div role="status" className="status status-error">
        <span>Cannot reach the MyWay server.</span>
        <button type="button" onClick={() => void health.refetch()} disabled={health.isFetching}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <p role="status" className="status status-ok">
      Connected · version {health.data.version}
    </p>
  );
}
