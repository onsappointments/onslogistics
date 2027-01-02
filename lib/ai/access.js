import {getServerSession} from "next-auth";
import {authOptions} from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import {pilotEnabled,approvedDbName,configuredDbMatches,validId} from "./config.mjs";
import {AiError} from "./gemini.mjs";
export async function aiActor(){
 if(!pilotEnabled()||!configuredDbMatches())throw new AiError("ONS PA preview is not enabled or isolated.",503);
 const session=await getServerSession(authOptions);
 if(!validId(session?.user?.id))throw new AiError("Admin access required.",403);
 const mongo=await connectDB();
 if(mongo.connection.name!==approvedDbName())throw new AiError("ONS PA database is not the approved test database.",503);
 const user=await User.findById(session.user.id).select("role adminType").lean();
 if(user?.role!=="admin")throw new AiError("Admin access required.",403);
 return {id:String(user._id),isSuper:user.adminType==="super_admin",db:mongo.connection.db};
}
