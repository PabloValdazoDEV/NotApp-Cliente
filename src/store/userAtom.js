import { atom } from "jotai";
import Cookies from "js-cookie"
import { tryMe } from "../api/auth";
import { readLastUser, writeLastUser } from "../utils/offlineStorage";

const user = atom(undefined);

const isOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

const fetchUser = atom(
    null, async (get, set) =>{
        const token = Cookies.get("token");
        if (!token) {
            set(user, null);
            return;
          }
          if (isOffline()) {
            set(user, readLastUser());
            return;
          }
          try{
            const response = await tryMe(token);
            // console.log(response.user)
            if (response?.user) {
              writeLastUser(response.user);
              set(user, response.user);
            } else if (isOffline()) {
              set(user, readLastUser());
            } else {
              set(user, null);
            }
          }catch(error){
            console.error("Error fetching user:", error.message);
            set(user, isOffline() ? readLastUser() : null);
          }
          
    }
)



export {user, fetchUser };
