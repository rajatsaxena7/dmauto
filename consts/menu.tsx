import { House, LucideWashingMachine, MessageCircle, Receipt, Settings2, ShoppingBag, TrainTrackIcon } from "lucide-react";

type FieldProps={
    label:string
    id:string
}


type SideBarProps={
    icon:React.ReactNode
} & FieldProps


export const SIDEBAR_MENU: SideBarProps[]=[
    {
        id:"1",
        label:'home',
        icon:<House/>,

    },
    {
            id:"2",
        label:'automations',
        icon:<LucideWashingMachine/>,


    },
    {
            id:"3",
        label:'integrations',
        icon:<TrainTrackIcon/>,

    },
     {
            id:"4",
        label:'conversations',
        icon:<MessageCircle/>,

    },
     {
            id:"5",
        label:'catalog',
        icon:<ShoppingBag/>,

    },
     {
            id:"6",
        label:'orders',
        icon:<Receipt/>,

    },
     {
            id:"7",
        label:'settings',
        icon:<Settings2/>,

    }
]