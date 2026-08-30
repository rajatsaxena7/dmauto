import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import React from 'react'


type Props = {
    state: boolean,
    className?: string
    children: React.ReactNode
    color?: string
}


const Loader = ({ children, state, className, color }: Props) => {
    return state ? <div className={cn(className)}>
        <Spinner style={color ? { color } : undefined} />
    </div> : children
}

export default Loader;