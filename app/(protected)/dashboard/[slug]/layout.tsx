"use client";
import Sidebar from '@/components/global/sidebar';
import { DashboardBackground } from '@/components/dashboard/dashboard-background';
import { Topbar } from '@/components/dashboard/topbar';
import React from 'react';

type Props = {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
};

const Layout = ({ children }: Props) => {
  return (
    <div className="min-h-screen lg:pl-[284px]">
      <DashboardBackground />
      <Sidebar />
      <div className="flex min-h-screen flex-col">
        <Topbar />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
};

export default Layout;
