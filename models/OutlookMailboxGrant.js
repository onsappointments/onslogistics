import mongoose from "mongoose";
const schema=new mongoose.Schema({_id:{type:String,required:true},userId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},address:{type:String,required:true},read:{type:Boolean,required:true},send:{type:Boolean,required:true},manage:{type:Boolean,required:true},updatedBy:{type:mongoose.Schema.Types.ObjectId,required:true}},{timestamps:true});
export default mongoose.models.OutlookMailboxGrant||mongoose.model("OutlookMailboxGrant",schema);
