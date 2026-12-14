import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setAuthUser, useAuth, type AuthUser } from "@barakah/auth-web";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

const signedInUser: AuthUser = {
  id: "local-test-user",
  email: "local-test@barakah.dev",
  firstName: "Local Test",
  lastName: null,
  profileImageUrl: null,
};

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function authResponse(user: AuthUser | null): Response {
  return {
    ok: true,
    json: async () => ({ user }),
  } as Response;
}

describe("shared web auth state", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    setAuthUser(null);
  });

  it("updates every mounted auth consumer after a local login", async () => {
    global.fetch = jest.fn().mockResolvedValue(authResponse(null));
    const wrapper = makeWrapper();
    const first = renderHook(() => useAuth(), { wrapper });
    const second = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    await act(async () => {
      setAuthUser(signedInUser);
    });

    expect(first.result.current.isAuthenticated).toBe(true);
    expect(second.result.current.user).toEqual(signedInUser);
    first.unmount();
    second.unmount();
  });

  it("does not let an older auth check undo a successful login", async () => {
    let finishAuthCheck!: (response: Response) => void;
    global.fetch = jest.fn(
      () => new Promise<Response>((resolve) => { finishAuthCheck = resolve; }),
    );
    const { result, unmount } = renderHook(() => useAuth(), { wrapper: makeWrapper() });

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    await act(async () => {
      setAuthUser(signedInUser);
    });
    await act(async () => {
      finishAuthCheck(authResponse(null));
    });

    expect(result.current.user).toEqual(signedInUser);
    expect(result.current.isAuthenticated).toBe(true);
    unmount();
  });
});
