import mongoose from "mongoose";
const schema=new mongoose.Schema({actorId:{type:mongoose.Schema.Types.ObjectId,required:true},targetId:{type:mongoose.Schema.Types.ObjectId,required:true},address:String,read:Boolean,send:Boolean,manage:Boolean},{timestamps:true});
export default mongoose.models.OutlookGrantAudit||mongoose.model("OutlookGrantAudit",schema);
