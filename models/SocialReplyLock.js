import mongoose from "mongoose";
const schema=new mongoose.Schema({_id:{type:String,required:true},replyKey:{type:String,required:true}},{timestamps:true});
export default mongoose.models.SocialReplyLock||mongoose.model("SocialReplyLock",schema);
