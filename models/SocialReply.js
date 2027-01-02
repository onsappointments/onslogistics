import mongoose from "mongoose";
const schema=new mongoose.Schema({
  _id:{type:String,required:true},
  branch:{type:String,required:true},profile:{type:String,required:true},platform:{type:String,required:true},
  accountId:{type:String,required:true},senderId:String,kind:String,externalId:String,
  enquiryId:{type:String,required:true},threadExternalId:String,conversationId:String,subject:String,recipient:String,
  ownerId:{type:mongoose.Schema.Types.ObjectId,required:true},ownerName:String,
  content:{type:String,required:true},mode:{type:String,enum:["dm","public","email","email-compose"],required:true},
  state:{type:String,enum:["pending","sent","rejected","unknown"],required:true},
  attachments:[{_id:false,name:String,size:Number,contentType:String,sha256:String}],
  providerId:String,providerStatus:Number,mock:Boolean
},{timestamps:true});
schema.index({branch:1,profile:1,platform:1,accountId:1,kind:1,senderId:1,createdAt:-1});
schema.index({branch:1,profile:1,platform:1,accountId:1,kind:1,threadExternalId:1,createdAt:-1});
export default mongoose.models.SocialReply||mongoose.model("SocialReply",schema);

