"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>Register Company</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Company name" />
          <Input placeholder="Admin email" type="email" />
          <Input placeholder="Password" type="password" />
          <Input placeholder="Confirm password" type="password" />
          <Button className="w-full">Create tenant</Button>
        </CardContent>
      </Card>
      <div className="mt-4 text-sm text-muted-foreground">
        Placeholder. Company + admin bootstrap will be implemented in the next phase.
      </div>
    </div>
  );
}
