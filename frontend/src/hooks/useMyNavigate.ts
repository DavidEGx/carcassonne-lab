import { useCallback } from "react";
import { useNavigate, useLocation, type NavigateOptions } from "react-router";

/**
 * Like navigate, but preserves query parameters.
 */
const useMyNavigate = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (path: string, options?: NavigateOptions) => {
      const newPath = location.search ? `${path}${location.search}` : path;
      return navigate(newPath, options);
    },
    [location.search, navigate],
  );
};

export default useMyNavigate;
