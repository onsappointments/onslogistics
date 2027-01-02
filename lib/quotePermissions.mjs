export function canCreateQuote(user){
 return user?.role==="admin"&&(user.adminType==="super_admin"||(["sales","manager"].includes(user.adminType)&&user.permissions?.includes("quote:request")===true));
}
