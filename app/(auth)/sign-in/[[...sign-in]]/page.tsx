import React from 'react';
import { SignIn } from '@clerk/nextjs';

const Page = () => {
  return <SignIn forceRedirectUrl="/dashboard" signUpForceRedirectUrl="/dashboard" />;
};

export default Page;
