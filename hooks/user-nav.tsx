import { usePathname } from "next/navigation";

export const usePath=()=>{
    const pathName=usePathname()
    const path =pathName.split('/')
    const page=path[path.length-1]
    const slug=path[2]
    return {page,pathName,slug}

}