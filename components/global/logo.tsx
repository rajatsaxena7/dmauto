import Image from "next/image";

const ASPECT = 665 / 375;

type LogoProps = {
  height?: number;
  className?: string;
};

const Logo = ({ height = 40, className }: LogoProps) => {
  const width = Math.round(height * ASPECT);
  return (
    <span className={className}>
      <Image src="/logo2.png" height={height} width={width} alt="mochise" className="dark:hidden" />
      <Image src="/logo.png" height={height} width={width} alt="mochise" className="hidden dark:block" />
    </span>
  );
};

export default Logo;
