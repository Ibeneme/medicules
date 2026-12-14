"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { API_CONFIG } from "@/api/config";

/** True once mounted in a browser that holds a session (access or refresh token).
 *  Starts false so server and first client render match. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const read = () => setSignedIn(!!(Cookies.get(API_CONFIG.ACCESS_TOKEN_KEY) || Cookies.get(API_CONFIG.REFRESH_TOKEN_KEY)));
    read();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, []);
  return signedIn;
}
