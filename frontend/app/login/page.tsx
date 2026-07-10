"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>Login</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Email" type="email" />
          <Input placeholder="Password" type="password" />
          <div className="flex items-center justify-between gap-3">
            <Button>Sign in</Button>
            <Button variant="outline">Forgot password</Button>
          </div>
        </CardContent>
      </Card>
      <div className="mt-4 text-sm text-muted-foreground">
        Placeholder. JWT auth will be implemented in the next phase.
      </div>
    </div>
  );
}
