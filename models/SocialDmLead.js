import mongoose from "mongoose";
// The BSON scope object is the primary key; Mongo's built-in _id uniqueness
// makes selecting a canonical message atomic even before secondary indexes.
const schema=new mongoose.Schema({
 _id:{type:mongoose.Schema.Types.Mixed,required:true},
 anchorId:{type:String,required:true},
 conflict:{type:Boolean,default:false}
},{timestamps:true,collection:"socialdmleads"});
export default mongoose.models.SocialDmLead||mongoose.model("SocialDmLead",schema);
