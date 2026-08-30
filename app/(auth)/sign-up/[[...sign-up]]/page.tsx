import React from 'react';
import { SignUp } from '@clerk/nextjs';

const Page = () => {
  return <SignUp forceRedirectUrl="/dashboard" signInForceRedirectUrl="/dashboard" />;
};

export default Page;
